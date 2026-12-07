import { PublicKey } from "@solana/web3.js";
import idl from "./morrow/idl.json";

/** `localnet` = MORROW's LiteSVM fork of Velocity devnet (scripts/localnet); `devnet` = public devnet. */
export type Cluster = "localnet" | "devnet";

const env = (k: string, fallback?: string): string => {
  const v = process.env[k];
  if (v !== undefined && v !== "") return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing env ${k}`);
};

export const CLUSTER = env("NEXT_PUBLIC_CLUSTER", "devnet") as Cluster;
export const RPC_URL = env(
  "NEXT_PUBLIC_RPC_URL",
  CLUSTER === "localnet" ? "http://127.0.0.1:8899" : "https://api.devnet.solana.com",
);
export const MORROW_PROGRAM_ID = new PublicKey(env("NEXT_PUBLIC_MORROW_PROGRAM_ID", idl.address));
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
