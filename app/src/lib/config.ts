import { PublicKey } from "@solana/web3.js";
import idl from "./morrow/idl.json";

/** `localnet` = MORROW's LiteSVM fork of Velocity devnet (scripts/localnet); `devnet` = public devnet. */
export type Cluster = "localnet" | "devnet";

// Next.js inlines only literal `process.env.NEXT_PUBLIC_*` reads into the browser bundle.
const or = (v: string | undefined, fallback: string) => (v !== undefined && v !== "" ? v : fallback);

export const CLUSTER = or(process.env.NEXT_PUBLIC_CLUSTER, "devnet") as Cluster;
export const RPC_URL = or(process.env.NEXT_PUBLIC_RPC_URL, CLUSTER === "localnet" ? "http://127.0.0.1:8899" : "https://api.devnet.solana.com");
export const MORROW_PROGRAM_ID = new PublicKey(or(process.env.NEXT_PUBLIC_MORROW_PROGRAM_ID, idl.address));
/** Velocity SDK config (markets, oracles, quote mint). The localnet forks devnet, so both use "devnet". */
export const VELOCITY_ENV = or(process.env.NEXT_PUBLIC_VELOCITY_ENV, "devnet") as "devnet";
/** Optional override; otherwise the venue's quote mint (dUSDT from the Velocity SDK config) is used. */
export const QUOTE_MINT_OVERRIDE = process.env.NEXT_PUBLIC_QUOTE_MINT ? new PublicKey(process.env.NEXT_PUBLIC_QUOTE_MINT) : null;

export function explorerTx(sig: string): string {
  if (CLUSTER === "localnet") return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}
export function explorerAddress(addr: string): string {
  if (CLUSTER === "localnet") return `https://explorer.solana.com/address/${addr}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `https://explorer.solana.com/address/${addr}?cluster=devnet`;
}
