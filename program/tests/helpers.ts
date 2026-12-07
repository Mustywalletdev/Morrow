import * as path from "path";
import * as fs from "fs";
import { BN, BorshCoder, EventParser, Idl, Program, AnchorProvider, Wallet } from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  ACCOUNT_SIZE,
  AccountLayout,
  MINT_SIZE,
  MintLayout,
  TOKEN_PROGRAM_ID,
  createInitializeMint2Instruction,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
} from "@solana/spl-token";
import { FailedTransactionMetadata, LiteSVM, TransactionMetadata } from "litesvm";
import { expect } from "chai";

export const PROGRAM_ID = new PublicKey("3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv");
export const VELOCITY_ID = new PublicKey("vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P");

// Velocity `User` layout (see docs/VELOCITY_SDK_NOTES.md).
export const VELOCITY_USER_LEN = 4496;
export const VELOCITY_USER_DISC = Buffer.from([159, 117, 95, 227, 239, 151, 58, 236]);
export const PNL_OFFSET = 4416;
export const SUB_ID_OFFSET = 4466;

export const NOW = 1_796_000_000; // ~ Dec 2026
export const DAY = 86_400;
export const USD = 1_000_000n; // 6-decimal test mint

const ROOT = path.join(__dirname, "..");
const idl: Idl = JSON.parse(fs.readFileSync(path.join(ROOT, "target/idl/morrow.json"), "utf8"));

export type TxResult = { ok: boolean; logs: string[]; events: { name: string; data: any }[] };

export class TestEnv {
  private static instance: TestEnv | null = null;
  /** One SVM per test run: LiteSVM instances are large. Tests isolate state with fresh wallets. */
  static shared(): TestEnv {
    if (!TestEnv.instance) TestEnv.instance = new TestEnv();
    TestEnv.instance.setTime(NOW);
    return TestEnv.instance;
  }

  svm: LiteSVM;
  program: Program;
  coder: BorshCoder;
  payer: Keypair;
  mintAuthority: Keypair;
  mint: PublicKey;

  constructor() {
    this.svm = new LiteSVM();
    this.svm.addProgramFromFile(PROGRAM_ID, path.join(ROOT, "target/deploy/morrow.so"));
    const conn = new Connection("http://127.0.0.1:1"); // never used: instructions are built offline
    this.payer = Keypair.generate();
    this.program = new Program(idl, new AnchorProvider(conn, new Wallet(this.payer), {}));
    this.coder = this.program.coder as BorshCoder; // camelCase names, like the app
    this.svm.airdrop(this.payer.publicKey, 1_000_000_000_000n);
    this.setTime(NOW);
    this.mintAuthority = this.payer;
    this.mint = this.createMint(6);
  }

  // ---------- chain plumbing ----------

  setTime(unix: number) {
    const c = this.svm.getClock();
    c.unixTimestamp = BigInt(unix);
    this.svm.setClock(c);
  }

  send(ixs: TransactionInstruction[], signers: Keypair[]): TxResult {
    this.svm.expireBlockhash(); // identical retries must not be deduplicated
    const tx = new Transaction();
    tx.recentBlockhash = this.svm.latestBlockhash();
    tx.feePayer = signers[0].publicKey;
    tx.add(...ixs);
    tx.sign(...signers);
    const res = this.svm.sendTransaction(tx);
    if (res instanceof FailedTransactionMetadata) {
      return { ok: false, logs: res.meta().logs(), events: [] };
    }
    const logs = (res as TransactionMetadata).logs();
    const events = [...new EventParser(PROGRAM_ID, this.coder).parseLogs(logs)];
    return { ok: true, logs, events };
  }

  newWallet(): Keypair {
    const kp = Keypair.generate();
    this.svm.airdrop(kp.publicKey, 100_000_000_000n);
    return kp;
  }

  createMint(decimals: number): PublicKey {
    const mint = Keypair.generate();
    const rent = this.svm.minimumBalanceForRentExemption(BigInt(MINT_SIZE));
    ok(
      this.send(
        [
          SystemProgram.createAccount({
            fromPubkey: this.payer.publicKey,
            newAccountPubkey: mint.publicKey,
            lamports: Number(rent),
            space: MINT_SIZE,
            programId: TOKEN_PROGRAM_ID,
          }),
          createInitializeMint2Instruction(mint.publicKey, decimals, this.mintAuthority.publicKey, null),
        ],
        [this.payer, mint],
      ),
    );
    return mint.publicKey;
  }

  /** Creates `owner`'s ATA for `mint` (default: savings mint) and mints `amount` into it. */
  fund(owner: PublicKey, amount: bigint, mint: PublicKey = this.mint): PublicKey {
    const ata = getAssociatedTokenAddressSync(mint, owner, true);
    const ixs = [createAssociatedTokenAccountIdempotentInstruction(this.payer.publicKey, ata, owner, mint)];
    if (amount > 0n) ixs.push(createMintToInstruction(mint, ata, this.mintAuthority.publicKey, amount));
    ok(this.send(ixs, [this.payer]));
    return ata;
  }

  tokenBalance(account: PublicKey): bigint {
    const a = this.svm.getAccount(account);
    if (!a) return 0n;
    return AccountLayout.decode(Buffer.from(a.data)).amount;
  }

  // ---------- Velocity mock (Mode A) ----------

  static velocityUserPda(owner: PublicKey, subAccountId = 0): PublicKey {
    const sub = Buffer.alloc(2);
    sub.writeUInt16LE(subAccountId);
    return PublicKey.findProgramAddressSync([Buffer.from("user"), owner.toBuffer(), sub], VELOCITY_ID)[0];
  }

  velocityUserData(authority: PublicKey, pnl: bigint, subAccountId = 0): Uint8Array {
    const data = Buffer.alloc(VELOCITY_USER_LEN);
    VELOCITY_USER_DISC.copy(data, 0);
    authority.toBuffer().copy(data, 8);
    data.writeBigInt64LE(pnl, PNL_OFFSET);
    data.writeUInt16LE(subAccountId, SUB_ID_OFFSET);
    return data;
  }

  /** Writes the owner's Velocity sub-account 0 with `settled_perp_pnl = pnl` (base units). */
  setPnl(owner: PublicKey, pnl: bigint, opts: { address?: PublicKey; programOwner?: PublicKey; authority?: PublicKey } = {}) {
    this.svm.setAccount(opts.address ?? TestEnv.velocityUserPda(owner), {
      lamports: 1_000_000_000,
      data: this.velocityUserData(opts.authority ?? owner, pnl),
      owner: opts.programOwner ?? VELOCITY_ID,
      executable: false,
    });
  }

  // ---------- MORROW PDAs ----------

  static userConfigPda(owner: PublicKey) {
    return PublicKey.findProgramAddressSync([Buffer.from("user"), owner.toBuffer()], PROGRAM_ID)[0];
  }
  static vaultPda(owner: PublicKey, id: number) {
    const b = Buffer.alloc(2);
    b.writeUInt16LE(id);
    return PublicKey.findProgramAddressSync([Buffer.from("vault"), owner.toBuffer(), b], PROGRAM_ID)[0];
  }
  static vaultTokenPda(vault: PublicKey) {
    return PublicKey.findProgramAddressSync([Buffer.from("vault_token"), vault.toBuffer()], PROGRAM_ID)[0];
  }

  fetch(name: "userConfig" | "vault", address: PublicKey): any {
    const a = this.svm.getAccount(address);
    if (!a) return null;
    return this.coder.accounts.decode(name, Buffer.from(a.data));
  }

  // ---------- MORROW instructions ----------

  initUserIx(owner: PublicKey, opts: { mint?: PublicKey; velocityUser?: PublicKey } = {}) {
    return this.program.methods
      .initUser()
      .accountsStrict({
        owner,
        userConfig: TestEnv.userConfigPda(owner),
        mint: opts.mint ?? this.mint,
        velocityUser: opts.velocityUser ?? TestEnv.velocityUserPda(owner),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  async createVaultIx(
    owner: PublicKey,
    vaultId: number,
    p: { name: string; purpose?: string; mode: "flexible" | "timeLocked" | "beneficiary"; beneficiary?: PublicKey | null; unlockTs?: number },
    mint: PublicKey = this.mint,
  ) {
    const vault = TestEnv.vaultPda(owner, vaultId);
    return this.program.methods
      .createVault(p.name, { [p.purpose ?? "child"]: {} }, { [p.mode]: {} }, p.beneficiary ?? null, new BN(p.unlockTs ?? 0))
      .accountsStrict({
        owner,
        userConfig: TestEnv.userConfigPda(owner),
        vault,
        vaultTokenAccount: TestEnv.vaultTokenPda(vault),
        mint,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  setSplitsIx(owner: PublicKey, splits: { vaultId: number; bps: number }[], vaults?: PublicKey[]) {
    const accts = vaults ?? splits.map((s) => TestEnv.vaultPda(owner, s.vaultId));
    return this.program.methods
      .setSplits(splits)
      .accountsStrict({ owner, userConfig: TestEnv.userConfigPda(owner) })
      .remainingAccounts(accts.map((pubkey) => ({ pubkey, isSigner: false, isWritable: false })))
      .instruction();
  }

  /** remaining = [vault, vault token] per active split; override to test forgeries. */
  allocateIx(
    owner: PublicKey,
    maxTotal: bigint,
    vaultIds: number[],
    opts: { remaining?: PublicKey[]; ownerTokenAccount?: PublicKey; mint?: PublicKey; velocityUser?: PublicKey } = {},
  ) {
    const remaining =
      opts.remaining ??
      vaultIds.flatMap((id) => {
        const v = TestEnv.vaultPda(owner, id);
        return [v, TestEnv.vaultTokenPda(v)];
      });
    const mint = opts.mint ?? this.mint;
    return this.program.methods
      .allocate(new BN(maxTotal.toString()))
      .accountsStrict({
        owner,
        userConfig: TestEnv.userConfigPda(owner),
        mint,
        ownerTokenAccount: opts.ownerTokenAccount ?? getAssociatedTokenAddressSync(mint, owner, true),
        velocityUser: opts.velocityUser ?? TestEnv.velocityUserPda(owner),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .remainingAccounts(remaining.map((pubkey) => ({ pubkey, isSigner: false, isWritable: true })))
      .instruction();
  }

  depositIx(depositor: PublicKey, vault: PublicKey, amount: bigint, depositorTokenAccount?: PublicKey, mint: PublicKey = this.mint) {
    return this.program.methods
      .deposit(new BN(amount.toString()))
      .accountsStrict({
        depositor,
        vault,
        vaultTokenAccount: TestEnv.vaultTokenPda(vault),
        mint,
        depositorTokenAccount: depositorTokenAccount ?? getAssociatedTokenAddressSync(mint, depositor, true),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .instruction();
  }

  withdrawIx(signer: PublicKey, vault: PublicKey, amount: bigint, destination?: PublicKey) {
    return this.program.methods
      .withdraw(new BN(amount.toString()))
      .accountsStrict({
        signer,
        vault,
        vaultTokenAccount: TestEnv.vaultTokenPda(vault),
        mint: this.mint,
        destination: destination ?? getAssociatedTokenAddressSync(this.mint, signer, true),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .instruction();
  }

  // ---------- scenario helpers ----------

  /** Wallet with a Velocity account at `startPnl`, an initialised UserConfig and `balance` of the savings mint. */
  async onboard(startPnl: bigint = 0n, balance: bigint = 1_000_000n * USD): Promise<Keypair> {
    const owner = this.newWallet();
    this.setPnl(owner.publicKey, startPnl);
    this.fund(owner.publicKey, balance);
    ok(this.send([await this.initUserIx(owner.publicKey)], [owner]));
    return owner;
  }

  /** Creates flexible vaults named v0..vN-1 and sets the given bps splits across them. */
  async withSplits(owner: Keypair, bps: number[]): Promise<PublicKey[]> {
    const start = this.fetch("userConfig", TestEnv.userConfigPda(owner.publicKey)).vaultCount as number;
    for (let i = 0; i < bps.length; i += 4) {
      const ixs = [];
      for (let j = i; j < Math.min(i + 4, bps.length); j++)
        ixs.push(await this.createVaultIx(owner.publicKey, start + j, { name: `v${start + j}`, mode: "flexible" }));
      ok(this.send(ixs, [owner]));
    }
    const splits = bps.map((b, i) => ({ vaultId: start + i, bps: b }));
    ok(this.send([await this.setSplitsIx(owner.publicKey, splits)], [owner]));
    return bps.map((_, i) => TestEnv.vaultPda(owner.publicKey, start + i));
  }

  vaultBalances(vaults: PublicKey[]): bigint[] {
    return vaults.map((v) => this.tokenBalance(TestEnv.vaultTokenPda(v)));
  }
}

export function ok(r: TxResult): TxResult {
  if (!r.ok) throw new Error("transaction failed:\n" + r.logs.join("\n"));
  return r;
}

/** Asserts the transaction failed with the given Anchor error name (or any log substring). */
export function fails(r: TxResult, expected: string) {
  expect(r.ok, `expected failure "${expected}" but transaction succeeded`).to.equal(false);
  const joined = r.logs.join("\n");
  const hit = joined.includes(`Error Code: ${expected}.`) || joined.includes(expected);
  expect(hit, `expected "${expected}" in logs:\n${joined}`).to.equal(true);
}
