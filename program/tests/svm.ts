/**
 * web3.js-shaped wrapper over LiteSVM 1.x's native binding (`svm.inner`), which takes raw bytes,
 * so tests keep using @solana/web3.js v1 types. Same approach as @velocity-exchange/sdk's
 * LiteSVM test adapter. (litesvm 0.8 aborted with std::bad_alloc on GitHub runners.)
 */
import { PublicKey, Transaction } from "@solana/web3.js";
import { Account, Clock, LiteSVM } from "litesvm";

type NativeAccount = { lamports(): bigint; data(): Uint8Array; owner(): Uint8Array; executable(): boolean; rentEpoch(): bigint };
type Meta = { logs(): string[] };
type Result = Meta | { err(): unknown; meta(): Meta };
type Native = {
  addProgramFromFile(pid: Uint8Array, path: string): void;
  airdrop(pk: Uint8Array, lamports: bigint): Result | null;
  getAccount(pk: Uint8Array): NativeAccount | null;
  setAccount(pk: Uint8Array, a: Account): void;
  getClock(): Clock;
  setClock(c: Clock): void;
  latestBlockhash(): string;
  expireBlockhash(): void;
  minimumBalanceForRentExemption(len: bigint): bigint;
  sendLegacyTransaction(bytes: Uint8Array): Result;
};

export interface AccountView {
  lamports: number;
  data: Buffer;
  owner: PublicKey;
  executable: boolean;
}

export type SendResult = { ok: true; logs: string[] } | { ok: false; logs: string[]; err: unknown };

const U64_MAX = (1n << 64n) - 1n;

export class Svm {
  private readonly inner: Native;

  constructor() {
    const svm = new LiteSVM().withSigverify(true).withBlockhashCheck(true);
    this.inner = (svm as unknown as { inner: Native }).inner;
  }

  addProgramFromFile(programId: PublicKey, path: string) {
    this.inner.addProgramFromFile(programId.toBytes(), path);
  }

  airdrop(pk: PublicKey, lamports: bigint) {
    const r = this.inner.airdrop(pk.toBytes(), lamports);
    if (!r || "err" in r) throw new Error(`airdrop to ${pk.toBase58()} failed`);
  }

  getAccount(pk: PublicKey): AccountView | null {
    const a = this.inner.getAccount(pk.toBytes());
    if (!a) return null;
    return { lamports: Number(a.lamports()), data: Buffer.from(a.data()), owner: new PublicKey(a.owner()), executable: a.executable() };
  }

  setAccount(pk: PublicKey, a: { lamports: number | bigint; data: Uint8Array; owner: PublicKey; executable?: boolean }) {
    this.inner.setAccount(pk.toBytes(), new Account(BigInt(a.lamports), a.data, a.owner.toBytes(), a.executable ?? false, U64_MAX));
  }

  getClock(): Clock {
    return this.inner.getClock();
  }

  setUnixTimestamp(unix: bigint) {
    const c = this.inner.getClock();
    this.inner.setClock(new Clock(c.slot, c.epochStartTimestamp, c.epoch, c.leaderScheduleEpoch, unix));
  }

  latestBlockhash(): string {
    return this.inner.latestBlockhash();
  }

  expireBlockhash() {
    this.inner.expireBlockhash();
  }

  minimumBalanceForRentExemption(len: bigint): bigint {
    return this.inner.minimumBalanceForRentExemption(len);
  }

  sendTransaction(tx: Transaction): SendResult {
    const r = this.inner.sendLegacyTransaction(tx.serialize());
    if ("err" in r && typeof r.err === "function") return { ok: false, logs: r.meta().logs(), err: r.err() };
    return { ok: true, logs: (r as Meta).logs() };
  }
}
