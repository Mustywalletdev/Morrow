/**
 * LocalChain: one in-process LiteSVM running Velocity's real devnet program binary and MORROW,
 * with devnet accounts cloned lazily on first touch, a wall-clock-driven Clock, and Pyth Lazer
 * oracle accounts whose prices we control. Localnet only: nothing here touches devnet state.
 */
import { Connection, PublicKey, Transaction, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { Account, Clock, LiteSVM } from "litesvm";

// The napi binding underneath LiteSVM takes raw bytes; the public wrapper wants @solana/kit types.
type Native = {
  getAccount(pk: Uint8Array): { lamports(): bigint; data(): Uint8Array; owner(): Uint8Array; executable(): boolean; rentEpoch(): bigint } | null;
  setAccount(pk: Uint8Array, a: Account): void;
  getProgramAccounts(pid: Uint8Array): { address(): Uint8Array; account(): ReturnType<Native["getAccount"]> }[];
  getBalance(pk: Uint8Array): bigint | null;
  latestBlockhash(): string;
  expireBlockhash(): void;
  addProgram(pid: Uint8Array, bytes: Uint8Array): void;
  sendLegacyTransaction(b: Uint8Array): TxResult;
  sendVersionedTransaction(b: Uint8Array): TxResult;
  simulateLegacyTransaction(b: Uint8Array): TxResult;
  simulateVersionedTransaction(b: Uint8Array): TxResult;
  setSigverify(v: boolean): void;
  warpToSlot(slot: bigint): void;
  getClock(): Clock;
  setClock(c: Clock): void;
  minimumBalanceForRentExemption(len: bigint): bigint;
  airdrop(pk: Uint8Array, lamports: bigint): TxResult | null;
};
type Meta = { logs(): string[]; computeUnitsConsumed(): bigint };
type TxResult = (Meta & { err?: undefined }) | { err(): unknown; meta(): Meta };

export const LAZER_DISC = Buffer.from([159, 7, 161, 249, 34, 81, 121, 133]);
const SLOT_MS = 400;

export interface TxRecord {
  signature: string;
  slot: number;
  blockTime: number;
  err: unknown; // RPC JSON shape
  logs: string[];
  unitsConsumed: number;
  raw: Buffer;
  versioned: boolean;
  keys: string[];
}

export interface AccountJson {
  lamports: number;
  owner: string;
  data: [string, "base64"];
  executable: boolean;
  rentEpoch: number;
  space: number;
}

const U64_MAX = (1n << 64n) - 1n;

/** Map a LiteSVM napi transaction error to the JSON-RPC shape web3.js expects. */
export function errorJson(err: unknown): unknown {
  const TX = ["AccountInUse", "AccountLoadedTwice", "AccountNotFound", "ProgramAccountNotFound", "InsufficientFundsForFee", "InvalidAccountForFee", "AlreadyProcessed", "BlockhashNotFound", "CallChainTooDeep", "MissingSignatureForFee", "InvalidAccountIndex", "SignatureFailure", "InvalidProgramForExecution", "SanitizeFailure", "ClusterMaintenance", "AccountBorrowOutstanding", "WouldExceedMaxBlockCostLimit", "UnsupportedVersion", "InvalidWritableAccount", "WouldExceedMaxAccountCostLimit", "WouldExceedAccountDataBlockLimit", "TooManyAccountLocks", "AddressLookupTableNotFound", "InvalidAddressLookupTableOwner", "InvalidAddressLookupTableData", "InvalidAddressLookupTableIndex", "InvalidRentPayingAccount", "WouldExceedMaxVoteCostLimit", "WouldExceedAccountDataTotalLimit", "MaxLoadedAccountsDataSizeExceeded", "ResanitizationNeeded", "InvalidLoadedAccountsDataSizeLimit", "UnbalancedTransaction", "ProgramCacheHitMaxLimit", "CommitCancelled"];
  const IX = ["GenericError", "InvalidArgument", "InvalidInstructionData", "InvalidAccountData", "AccountDataTooSmall", "InsufficientFunds", "IncorrectProgramId", "MissingRequiredSignature", "AccountAlreadyInitialized", "UninitializedAccount", "UnbalancedInstruction", "ModifiedProgramId", "ExternalAccountLamportSpend", "ExternalAccountDataModified", "ReadonlyLamportChange", "ReadonlyDataModified", "DuplicateAccountIndex", "ExecutableModified", "RentEpochModified", "NotEnoughAccountKeys", "AccountDataSizeChanged", "AccountNotExecutable", "AccountBorrowFailed", "AccountBorrowOutstanding", "DuplicateAccountOutOfSync", "InvalidError", "ExecutableDataModified", "ExecutableLamportChange", "ExecutableAccountNotRentExempt", "UnsupportedProgramId", "CallDepth", "MissingAccount", "ReentrancyNotAllowed", "MaxSeedLengthExceeded", "InvalidSeeds", "InvalidRealloc", "ComputationalBudgetExceeded", "PrivilegeEscalation", "ProgramEnvironmentSetupFailure", "ProgramFailedToComplete", "ProgramFailedToCompile", "Immutable", "IncorrectAuthority", "AccountNotRentExempt", "InvalidAccountOwner", "ArithmeticOverflow", "UnsupportedSysvar", "IllegalOwner", "MaxAccountsDataAllocationsExceeded", "MaxAccountsExceeded", "MaxInstructionTraceLengthExceeded", "BuiltinProgramsMustConsumeComputeUnits", "BorshIoError"];
  if (typeof err === "number") return TX[err] ?? `TransactionError${err}`;
  const e = err as { index?: number; err?: () => unknown; accountIndex?: number; constructor?: { name: string } };
  if (typeof e?.index === "number" && typeof e.err === "function") {
    const inner = e.err() as number | { code?: number };
    if (typeof inner === "number") return { InstructionError: [e.index, IX[inner] ?? "GenericError"] };
    if (typeof inner?.code === "number") return { InstructionError: [e.index, { Custom: inner.code }] };
    return { InstructionError: [e.index, { BorshIoError: "" }] };
  }
  if (typeof e?.index === "number") return { DuplicateInstruction: e.index };
  if (typeof e?.accountIndex === "number") return { InsufficientFundsForRent: { account_index: e.accountIndex } };
  return String(e?.constructor?.name ?? err);
}

const isFailed = (r: TxResult): r is { err(): unknown; meta(): Meta } => typeof (r as { err?: unknown }).err === "function";

export function decodeTx(raw: Buffer): { tx: Transaction | VersionedTransaction; versioned: boolean; keys: PublicKey[]; signature: string } {
  // Byte after the signatures: high bit set => versioned message.
  const vtx = VersionedTransaction.deserialize(raw);
  const versioned = vtx.version !== "legacy";
  const keys = vtx.message.staticAccountKeys;
  const signature = bs58.encode(vtx.signatures[0]);
  return { tx: versioned ? vtx : Transaction.from(raw), versioned, keys, signature };
}

export class LocalChain {
  readonly svm: LiteSVM;
  readonly native: Native;
  readonly remote: Connection;
  private checked = new Set<string>();
  readonly txs = new Map<string, TxRecord>();
  /** address -> signatures, oldest first */
  private byAddress = new Map<string, string[]>();
  private startWall = Date.now();
  private startSlot = 0n;
  private startUnix = 0n;
  private warpSeconds = 0n;
  /** Lazer oracles we own: address -> USD price. */
  readonly oraclePrices = new Map<string, number>();
  private listeners = new Set<(r: TxRecord) => void>();
  cloneCount = 0;

  constructor(remoteUrl: string) {
    this.remote = new Connection(remoteUrl, "confirmed");
    this.svm = new LiteSVM().withBlockhashCheck(false).withSigverify(true).withTransactionHistory(0n);
    this.native = (this.svm as unknown as { inner: Native }).inner;
  }

  onTx(fn: (r: TxRecord) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // ---------- clock ----------
  async syncClockToRemote() {
    const slot = await this.remote.getSlot();
    const time = (await this.remote.getBlockTime(slot - 10)) ?? Math.floor(Date.now() / 1000);
    this.startSlot = BigInt(slot);
    this.startUnix = BigInt(time);
    this.startWall = Date.now();
    this.tick();
  }

  /** Advance slot/time to wall clock (+ any warp). Called before every read/write. */
  tick() {
    const elapsedMs = BigInt(Date.now() - this.startWall);
    const slot = this.startSlot + elapsedMs / BigInt(SLOT_MS) + this.warpSeconds * 1000n / BigInt(SLOT_MS);
    const unix = this.startUnix + elapsedMs / 1000n + this.warpSeconds;
    const c = this.native.getClock();
    if (slot <= c.slot && unix <= c.unixTimestamp) return;
    const s = slot > c.slot ? slot : c.slot;
    const u = unix > c.unixTimestamp ? unix : c.unixTimestamp;
    this.native.warpToSlot(s);
    this.native.setClock(new Clock(s, c.epochStartTimestamp, c.epoch, c.leaderScheduleEpoch, u));
    this.refreshOracles();
  }

  /** Jump the clock forward (demo: time-locked vaults). */
  warp(seconds: number) {
    this.warpSeconds += BigInt(Math.max(0, Math.floor(seconds)));
    this.tick();
  }

  slot(): number {
    return Number(this.native.getClock().slot);
  }
  unix(): number {
    return Number(this.native.getClock().unixTimestamp);
  }

  // ---------- accounts ----------
  private hasLocal(pk: PublicKey) {
    return this.native.getAccount(pk.toBytes()) !== null;
  }

  /** Clone any of `keys` that exist on devnet and not yet locally. Executables are skipped (programs load explicitly). */
  async ensure(keys: (PublicKey | string)[]) {
    const todo = [...new Set(keys.map((k) => (typeof k === "string" ? k : k.toBase58())))].filter(
      (k) => !this.checked.has(k) && !this.hasLocal(new PublicKey(k)),
    );
    for (let i = 0; i < todo.length; i += 100) {
      const chunk = todo.slice(i, i + 100).map((k) => new PublicKey(k));
      const infos = await this.remote.getMultipleAccountsInfo(chunk);
      infos.forEach((info, j) => {
        this.checked.add(chunk[j].toBase58());
        if (!info || info.executable || this.hasLocal(chunk[j])) return;
        this.setAccount(chunk[j], { lamports: info.lamports, data: Buffer.from(info.data), owner: info.owner, executable: false });
        this.cloneCount++;
      });
    }
  }

  setAccount(pk: PublicKey, a: { lamports: number | bigint; data: Buffer; owner: PublicKey; executable?: boolean }) {
    this.native.setAccount(pk.toBytes(), new Account(BigInt(a.lamports), a.data, a.owner.toBytes(), a.executable ?? false, U64_MAX));
    this.checked.add(pk.toBase58());
  }

  getAccount(pk: PublicKey): { lamports: number; owner: PublicKey; data: Buffer; executable: boolean } | null {
    const a = this.native.getAccount(pk.toBytes());
    if (!a || (a.lamports() === 0n && a.data().length === 0)) return null;
    return { lamports: Number(a.lamports()), owner: new PublicKey(a.owner()), data: Buffer.from(a.data()), executable: a.executable() };
  }

  async getAccountJson(pk: PublicKey): Promise<AccountJson | null> {
    await this.ensure([pk]);
    const a = this.getAccount(pk);
    if (!a) return null;
    return { lamports: a.lamports, owner: a.owner.toBase58(), data: [a.data.toString("base64"), "base64"], executable: a.executable, rentEpoch: 0, space: a.data.length };
  }

  programAccounts(programId: PublicKey) {
    return this.native.getProgramAccounts(programId.toBytes()).map((x) => ({ pubkey: new PublicKey(x.address()), account: x.account()! }));
  }

  airdrop(pk: PublicKey, lamports: bigint): string {
    const cur = this.native.getAccount(pk.toBytes());
    const data = cur ? Buffer.from(cur.data()) : Buffer.alloc(0);
    const owner = cur ? new PublicKey(cur.owner()) : new PublicKey("11111111111111111111111111111111");
    this.setAccount(pk, { lamports: (cur?.lamports() ?? 0n) + lamports, data, owner, executable: cur?.executable() ?? false });
    // record a synthetic "transaction" so confirmTransaction(airdropSig) works
    const signature = bs58.encode(Buffer.from(crypto.getRandomValues(new Uint8Array(64))));
    this.record({ signature, slot: this.slot(), blockTime: this.unix(), err: null, logs: ["localnet airdrop"], unitsConsumed: 0, raw: Buffer.alloc(0), versioned: false, keys: [pk.toBase58()] });
    return signature;
  }

  addProgram(programId: PublicKey, elf: Buffer) {
    this.native.addProgram(programId.toBytes(), elf);
    this.checked.add(programId.toBase58());
  }

  // ---------- oracles ----------
  /** Take ownership of a Pyth Lazer oracle account; price defaults to its cloned value. */
  async controlOracle(oracle: PublicKey, price?: number) {
    await this.ensure([oracle]);
    const a = this.getAccount(oracle);
    if (price === undefined) {
      if (!a || !a.data.subarray(0, 8).equals(LAZER_DISC)) throw new Error(`${oracle.toBase58()} is not a Pyth Lazer oracle account`);
      price = Number(a.data.readBigInt64LE(8)) * 10 ** a.data.readInt32LE(32);
    }
    this.oraclePrices.set(oracle.toBase58(), price);
    this.writeOracle(oracle, price, a?.owner);
  }

  setOraclePrice(oracle: PublicKey, price: number) {
    if (!this.oraclePrices.has(oracle.toBase58())) throw new Error(`oracle ${oracle.toBase58()} is not controlled`);
    this.oraclePrices.set(oracle.toBase58(), price);
    this.writeOracle(oracle, price);
  }

  private refreshOracles() {
    for (const [k, p] of this.oraclePrices) this.writeOracle(new PublicKey(k), p);
  }

  /** PythLazerOracle: disc | price i64 | publish_time u64 (µs) | posted_slot u64 | exponent i32 | pad | conf u64. */
  private writeOracle(oracle: PublicKey, usd: number, owner?: PublicKey) {
    const c = this.native.getClock();
    const data = Buffer.alloc(48);
    LAZER_DISC.copy(data, 0);
    const price = BigInt(Math.round(usd * 1e8));
    data.writeBigInt64LE(price, 8);
    data.writeBigUInt64LE(c.unixTimestamp * 1_000_000n, 16);
    data.writeBigUInt64LE(c.slot, 24);
    data.writeInt32LE(-8, 32);
    data.writeBigUInt64LE(price / 10_000n, 40); // 1 bp confidence
    const cur = this.getAccount(oracle);
    this.setAccount(oracle, { lamports: cur?.lamports ?? 1_000_000_000, data, owner: owner ?? cur?.owner ?? PublicKey.default });
  }

  // ---------- transactions ----------
  private record(r: TxRecord) {
    this.txs.set(r.signature, r);
    for (const k of r.keys) {
      const l = this.byAddress.get(k) ?? [];
      l.push(r.signature);
      this.byAddress.set(k, l);
    }
    for (const fn of this.listeners) fn(r);
  }

  async send(raw: Buffer): Promise<TxRecord> {
    this.tick();
    const { versioned, keys, signature } = decodeTx(raw);
    const prior = this.txs.get(signature);
    if (prior) return prior; // resend of identical bytes
    await this.ensure(keys);
    const res = versioned ? this.native.sendVersionedTransaction(raw) : this.native.sendLegacyTransaction(raw);
    const meta = isFailed(res) ? res.meta() : res;
    const rec: TxRecord = {
      signature,
      slot: this.slot(),
      blockTime: this.unix(),
      err: isFailed(res) ? errorJson(res.err()) : null,
      logs: meta.logs(),
      unitsConsumed: Number(meta.computeUnitsConsumed()),
      raw,
      versioned,
      keys: keys.map((k) => k.toBase58()),
    };
    // A failure before execution (bad signature, missing fee payer...) is not on-chain; don't index it.
    if (rec.err === null || (typeof rec.err === "object" && rec.err && "InstructionError" in rec.err)) this.record(rec);
    this.native.expireBlockhash(); // next getLatestBlockhash differs, so rebuilt txs never collide
    return rec;
  }

  async simulate(raw: Buffer, sigVerify: boolean) {
    this.tick();
    const { versioned, keys } = decodeTx(raw);
    await this.ensure(keys);
    this.native.setSigverify(sigVerify);
    try {
      const res = versioned ? this.native.simulateVersionedTransaction(raw) : this.native.simulateLegacyTransaction(raw);
      const meta = isFailed(res) ? res.meta() : (res as unknown as { meta(): Meta }).meta();
      return { err: isFailed(res) ? errorJson(res.err()) : null, logs: meta.logs(), unitsConsumed: Number(meta.computeUnitsConsumed()) };
    } finally {
      this.native.setSigverify(true);
    }
  }

  signaturesFor(address: string, limit = 1000, before?: string, until?: string): TxRecord[] {
    const list = this.byAddress.get(address) ?? [];
    const out: TxRecord[] = [];
    let started = !before;
    for (let i = list.length - 1; i >= 0 && out.length < limit; i--) {
      const sig = list[i];
      if (!started) {
        if (sig === before) started = true;
        continue;
      }
      if (sig === until) break;
      out.push(this.txs.get(sig)!);
    }
    return out;
  }

  latestBlockhash(): string {
    return this.native.latestBlockhash();
  }

  rentExempt(len: number): number {
    return Number(this.native.minimumBalanceForRentExemption(BigInt(len)));
  }
}

/** Upgradeable-loader program: read the ELF out of its ProgramData account, trimmed to the ELF's own length. */
export async function dumpUpgradeableProgram(remote: Connection, programId: PublicKey): Promise<Buffer | null> {
  const prog = await remote.getAccountInfo(programId);
  if (!prog) return null;
  const programData = new PublicKey(prog.data.subarray(4, 36));
  const pd = await remote.getAccountInfo(programData);
  if (!pd) return null;
  const elf = Buffer.from(pd.data.subarray(45));
  const shoff = Number(elf.readBigUInt64LE(0x28));
  const end = shoff + elf.readUInt16LE(0x3a) * elf.readUInt16LE(0x3c);
  return elf.subarray(0, end);
}
