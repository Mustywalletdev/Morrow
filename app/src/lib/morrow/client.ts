/**
 * MORROW program client: instruction builders, typed account fetchers and event parsing.
 * Knows nothing about Velocity: the venue supplies the account MORROW reads PnL from (Mode A).
 */
import { BN, BorshCoder, EventParser, Program, type Idl } from "@coral-xyz/anchor";
import { Connection, PublicKey, SystemProgram, TransactionInstruction, type ConfirmedSignatureInfo } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync, AccountLayout } from "@solana/spl-token";
import rawIdl from "./idl.json";
import { userConfigPda, vaultPda, vaultTokenPda } from "./pdas";

export type VaultPurpose = "child" | "home" | "retirement" | "giving" | "savings" | "other";
export type WithdrawalMode = "flexible" | "timeLocked" | "beneficiary";
export const VAULT_PURPOSES: VaultPurpose[] = ["child", "home", "retirement", "giving", "savings", "other"];
export const WITHDRAWAL_MODES: WithdrawalMode[] = ["flexible", "timeLocked", "beneficiary"];
export const MAX_SPLITS = 8;
export const MAX_NAME_BYTES = 32;

export interface Split {
  vaultId: number;
  bps: number;
}

export interface UserConfig {
  address: PublicKey;
  owner: PublicKey;
  mint: PublicKey;
  highWaterMark: bigint;
  totalAllocated: bigint;
  vaultCount: number;
  /** Active splits only, in order. */
  splits: Split[];
}

export interface Vault {
  address: PublicKey;
  owner: PublicKey;
  vaultId: number;
  name: string;
  purpose: VaultPurpose;
  mode: WithdrawalMode;
  beneficiary: PublicKey | null;
  unlockTs: number;
  mint: PublicKey;
  tokenAccount: PublicKey;
  totalFromTrading: bigint;
  totalDeposited: bigint;
  totalWithdrawn: bigint;
  contributionCount: number;
  createdTs: number;
  /** Current token balance of the vault's token account. */
  balance: bigint;
}

export type HistoryEntry = {
  kind: "allocated" | "deposited" | "withdrawn" | "created";
  vault: PublicKey;
  amount: bigint;
  /** Allocator / depositor / withdrawing signer. */
  from: PublicKey;
  ts: number;
  signature: string;
};

export interface ProtocolStats {
  users: number;
  vaults: Vault[];
  /** Sum of all vault balances. */
  totalInVaults: bigint;
  /** All-time amount moved from trading profit into vaults. */
  totalFromTrading: bigint;
  totalDeposited: bigint;
}

export type ActivityEntry = {
  kind: "joined" | "created" | "saved" | "deposited" | "withdrawn";
  actor: PublicKey;
  vault?: PublicKey;
  vaultName?: string;
  amount?: bigint;
  ts: number;
  signature: string;
};

const big = (bn: BN | number) => BigInt(bn.toString());
const variant = (o: Record<string, unknown>) => Object.keys(o)[0];

export class MorrowClient {
  readonly program: Program;
  readonly coder: BorshCoder;
  readonly programId: PublicKey;

  constructor(
    readonly connection: Connection,
    programId?: PublicKey,
  ) {
    const idl = { ...(rawIdl as Idl), address: (programId ?? new PublicKey(rawIdl.address)).toBase58() };
    // Read-only provider: instructions are built here and signed by the wallet elsewhere.
    this.program = new Program(idl, { connection } as never);
    this.coder = this.program.coder as BorshCoder;
    this.programId = this.program.programId;
  }

  userConfigAddress = (owner: PublicKey) => userConfigPda(this.programId, owner);
  vaultAddress = (owner: PublicKey, id: number) => vaultPda(this.programId, owner, id);
  vaultTokenAddress = (vault: PublicKey) => vaultTokenPda(this.programId, vault);

  // ---------------- instructions ----------------

  initUser(owner: PublicKey, mint: PublicKey, pnlAccount: PublicKey): Promise<TransactionInstruction> {
    return this.program.methods
      .initUser()
      .accountsStrict({
        owner,
        userConfig: this.userConfigAddress(owner),
        mint,
        velocityUser: pnlAccount,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  createVault(
    owner: PublicKey,
    mint: PublicKey,
    vaultId: number,
    p: { name: string; purpose: VaultPurpose; mode: WithdrawalMode; beneficiary: PublicKey | null; unlockTs: number },
  ): Promise<TransactionInstruction> {
    const vault = this.vaultAddress(owner, vaultId);
    return this.program.methods
      .createVault(p.name, { [p.purpose]: {} }, { [p.mode]: {} }, p.beneficiary, new BN(p.unlockTs))
      .accountsStrict({
        owner,
        userConfig: this.userConfigAddress(owner),
        vault,
        vaultTokenAccount: this.vaultTokenAddress(vault),
        mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  setSplits(owner: PublicKey, splits: Split[]): Promise<TransactionInstruction> {
    return this.program.methods
      .setSplits(splits)
      .accountsStrict({ owner, userConfig: this.userConfigAddress(owner) })
      .remainingAccounts(splits.map((s) => ({ pubkey: this.vaultAddress(owner, s.vaultId), isSigner: false, isWritable: false })))
      .instruction();
  }

  /** `vaultIds` must be the active split vault ids, in split order. */
  allocate(owner: PublicKey, mint: PublicKey, pnlAccount: PublicKey, maxTotal: bigint, vaultIds: number[]): Promise<TransactionInstruction> {
    return this.program.methods
      .allocate(new BN(maxTotal.toString()))
      .accountsStrict({
        owner,
        userConfig: this.userConfigAddress(owner),
        mint,
        ownerTokenAccount: getAssociatedTokenAddressSync(mint, owner, true),
        velocityUser: pnlAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .remainingAccounts(
        vaultIds.flatMap((id) => {
          const v = this.vaultAddress(owner, id);
          return [
            { pubkey: v, isSigner: false, isWritable: true },
            { pubkey: this.vaultTokenAddress(v), isSigner: false, isWritable: true },
          ];
        }),
      )
      .instruction();
  }

  deposit(depositor: PublicKey, vault: Vault, amount: bigint): Promise<TransactionInstruction> {
    return this.program.methods
      .deposit(new BN(amount.toString()))
      .accountsStrict({
        depositor,
        vault: vault.address,
        vaultTokenAccount: vault.tokenAccount,
        mint: vault.mint,
        depositorTokenAccount: getAssociatedTokenAddressSync(vault.mint, depositor, true),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .instruction();
  }

  withdraw(signer: PublicKey, vault: Vault, amount: bigint): Promise<TransactionInstruction> {
    return this.program.methods
      .withdraw(new BN(amount.toString()))
      .accountsStrict({
        signer,
        vault: vault.address,
        vaultTokenAccount: vault.tokenAccount,
        mint: vault.mint,
        destination: getAssociatedTokenAddressSync(vault.mint, signer, true),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .instruction();
  }

  // ---------------- accounts ----------------

  decodeUserConfig(address: PublicKey, data: Buffer): UserConfig {
    const a = this.coder.accounts.decode("userConfig", data);
    return {
      address,
      owner: a.owner,
      mint: a.mint,
      highWaterMark: big(a.highWaterMark),
      totalAllocated: big(a.totalAllocated),
      vaultCount: a.vaultCount,
      splits: a.splits.filter((s: { active: boolean }) => s.active).map((s: Split) => ({ vaultId: s.vaultId, bps: s.bps })),
    };
  }

  decodeVault(address: PublicKey, data: Buffer, balance: bigint): Vault {
    const a = this.coder.accounts.decode("vault", data);
    return {
      address,
      owner: a.owner,
      vaultId: a.vaultId,
      name: a.name,
      purpose: variant(a.purpose) as VaultPurpose,
      mode: variant(a.mode) as WithdrawalMode,
      beneficiary: a.beneficiary ?? null,
      unlockTs: Number(a.unlockTs.toString()),
      mint: a.mint,
      tokenAccount: a.tokenAccount,
      totalFromTrading: big(a.totalFromTrading),
      totalDeposited: big(a.totalDeposited),
      totalWithdrawn: big(a.totalWithdrawn),
      contributionCount: a.contributionCount,
      createdTs: Number(a.createdTs.toString()),
      balance,
    };
  }

  async fetchUserConfig(owner: PublicKey): Promise<UserConfig | null> {
    const address = this.userConfigAddress(owner);
    const info = await this.connection.getAccountInfo(address);
    return info ? this.decodeUserConfig(address, info.data) : null;
  }

  async fetchVaultByAddress(address: PublicKey): Promise<Vault | null> {
    const info = await this.connection.getAccountInfo(address);
    if (!info) return null;
    const a = this.coder.accounts.decode("vault", info.data);
    const tok = await this.connection.getAccountInfo(a.tokenAccount);
    return this.decodeVault(address, info.data, tok ? AccountLayout.decode(tok.data).amount : 0n);
  }

  /** All vaults of `owner` (ids 0..vaultCount-1), with balances, in two RPC round trips. */
  async fetchVaults(owner: PublicKey, vaultCount: number): Promise<Vault[]> {
    if (vaultCount === 0) return [];
    const addrs = Array.from({ length: vaultCount }, (_, i) => this.vaultAddress(owner, i));
    const toks = addrs.map((a) => this.vaultTokenAddress(a));
    const infos = await this.connection.getMultipleAccountsInfo([...addrs, ...toks]);
    const out: Vault[] = [];
    for (let i = 0; i < vaultCount; i++) {
      const v = infos[i];
      const t = infos[vaultCount + i];
      if (v) out.push(this.decodeVault(addrs[i], v.data, t ? AccountLayout.decode(t.data).amount : 0n));
    }
    return out;
  }

  /** Every MORROW account on the cluster (getProgramAccounts by discriminator) plus vault balances. */
  async fetchProtocolStats(): Promise<ProtocolStats> {
    const gpa = (name: string) => this.connection.getProgramAccounts(this.programId, { filters: [{ memcmp: this.coder.accounts.memcmp(name) }] });
    const [users, vaultAccs] = await Promise.all([gpa("userConfig"), gpa("vault")]);
    const decoded = vaultAccs.map((a) => ({ address: a.pubkey, data: a.account.data, token: this.coder.accounts.decode("vault", a.account.data).tokenAccount as PublicKey }));
    const balances: bigint[] = [];
    for (let i = 0; i < decoded.length; i += 100) {
      const infos = await this.connection.getMultipleAccountsInfo(decoded.slice(i, i + 100).map((d) => d.token));
      for (const t of infos) balances.push(t ? AccountLayout.decode(t.data).amount : 0n);
    }
    const vaults = decoded.map((d, i) => this.decodeVault(d.address, d.data, balances[i]));
    const sum = (f: (v: Vault) => bigint) => vaults.reduce((a, v) => a + f(v), 0n);
    return { users: users.length, vaults, totalInVaults: sum((v) => v.balance), totalFromTrading: sum((v) => v.totalFromTrading), totalDeposited: sum((v) => v.totalDeposited) };
  }

  /** Latest MORROW activity across all users, from the program's own transactions. */
  async fetchRecentActivity(limit = 20): Promise<ActivityEntry[]> {
    const sigs = (await this.connection.getSignaturesForAddress(this.programId, { limit })).filter((s) => !s.err);
    if (!sigs.length) return [];
    const opts = { maxSupportedTransactionVersion: 0, commitment: "confirmed" } as const;
    const ids = sigs.map((s) => s.signature);
    // One batch when the RPC allows it; rate-limited public endpoints get small sequential chunks instead.
    const txs = await this.connection.getTransactions(ids, opts).catch(async () => {
      const all: Awaited<ReturnType<Connection["getTransactions"]>> = [];
      for (let i = 0; i < ids.length; i += 4) {
        all.push(...(await this.connection.getTransactions(ids.slice(i, i + 4), opts).catch(() => ids.slice(i, i + 4).map(() => null))));
        await new Promise((r) => setTimeout(r, 250));
      }
      return all;
    });
    const out: ActivityEntry[] = [];
    txs.forEach((tx, i) => {
      if (!tx?.meta?.logMessages) return;
      const signature = sigs[i].signature;
      for (const ev of this.parseEvents(tx.meta.logMessages)) {
        const d = ev.data;
        const ts = Number(d.ts?.toString() ?? tx.blockTime ?? 0);
        if (ev.name === "userInitialized") out.push({ kind: "joined", actor: d.owner, ts, signature });
        if (ev.name === "vaultCreated") out.push({ kind: "created", actor: d.owner, vault: d.vault, vaultName: d.name, ts, signature });
        if (ev.name === "allocated") out.push({ kind: "saved", actor: d.owner, vault: d.vault, amount: big(d.amount), ts, signature });
        if (ev.name === "deposited") out.push({ kind: "deposited", actor: d.depositor, vault: d.vault, amount: big(d.amount), ts, signature });
        if (ev.name === "withdrawn") out.push({ kind: "withdrawn", actor: d.signer, vault: d.vault, amount: big(d.amount), ts, signature });
      }
    });
    return out.sort((a, b) => b.ts - a.ts);
  }

  // ---------------- events / history ----------------

  parseEvents(logs: string[]): { name: string; data: any }[] {
    return [...new EventParser(this.programId, this.coder).parseLogs(logs)];
  }

  /** Rebuilds a vault's contribution history from MORROW events in its transactions. */
  async fetchVaultHistory(vault: PublicKey, limit = 100): Promise<HistoryEntry[]> {
    const sigs: ConfirmedSignatureInfo[] = await this.connection.getSignaturesForAddress(vault, { limit });
    const ok = sigs.filter((s) => !s.err);
    const txs = await Promise.all(ok.map((s) => this.connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" })));
    const out: HistoryEntry[] = [];
    txs.forEach((tx, i) => {
      if (!tx?.meta?.logMessages) return;
      for (const ev of this.parseEvents(tx.meta.logMessages)) {
        const d = ev.data;
        const base = { signature: ok[i].signature, ts: Number(d.ts?.toString() ?? tx.blockTime ?? 0) };
        if (ev.name === "allocated" && d.vault.equals(vault)) out.push({ ...base, kind: "allocated", vault, amount: big(d.amount), from: d.owner });
        if (ev.name === "deposited" && d.vault.equals(vault)) out.push({ ...base, kind: "deposited", vault, amount: big(d.amount), from: d.depositor });
        if (ev.name === "withdrawn" && d.vault.equals(vault)) out.push({ ...base, kind: "withdrawn", vault, amount: big(d.amount), from: d.signer });
        if (ev.name === "vaultCreated" && d.vault.equals(vault)) out.push({ ...base, kind: "created", vault, amount: 0n, from: d.owner });
      }
    });
    return out.sort((a, b) => b.ts - a.ts);
  }
}

// ---------------- rules shared with the UI (mirror the on-chain checks) ----------------

export function validateVaultInput(p: { name: string; mode: WithdrawalMode; beneficiary: PublicKey | null; unlockTs: number }, nowTs: number): string | null {
  const bytes = new TextEncoder().encode(p.name).length;
  if (bytes === 0) return "Name is required";
  if (bytes > MAX_NAME_BYTES) return `Name is ${bytes} bytes; the limit is ${MAX_NAME_BYTES}`;
  if (p.mode === "beneficiary" && !p.beneficiary) return "A beneficiary vault needs a beneficiary wallet";
  if (p.mode !== "beneficiary" && p.beneficiary) return "Only beneficiary vaults have a beneficiary";
  if (p.mode === "flexible" && p.unlockTs !== 0) return "Flexible vaults have no unlock date";
  if (p.mode !== "flexible" && p.unlockTs <= nowTs) return "Unlock date must be in the future";
  return null;
}

/** Why `signer` cannot withdraw right now, or null if they can. Mirrors `check_withdraw_allowed`. */
export function withdrawBlockReason(v: Vault, signer: PublicKey | null, nowTs: number): string | null {
  if (!signer) return "Connect a wallet";
  const date = new Date(v.unlockTs * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  if (v.mode === "beneficiary") {
    if (!v.beneficiary || !signer.equals(v.beneficiary)) return "Only the beneficiary can withdraw";
    if (nowTs < v.unlockTs) return `Locked until ${date}`;
  } else {
    if (!signer.equals(v.owner)) return "Only the owner can withdraw";
    if (v.mode === "timeLocked" && nowTs < v.unlockTs) return `Locked until ${date}`;
  }
  if (v.balance === 0n) return "Vault is empty";
  return null;
}
