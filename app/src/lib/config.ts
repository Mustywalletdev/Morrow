import { PublicKey } from "@solana/web3.js";
import idl from "./morrow/idl.json";

/** `localnet` = MORROW's LiteSVM fork of Velocity devnet (scripts/localnet); `devnet` = public devnet. */
export type Cluster = "localnet" | "devnet";

// Next.js inlines only literal `process.env.NEXT_PUBLIC_*` reads into the browser bundle.
const or = (v: string | undefined, fallback: string) => (v !== undefined && v !== "" ? v : fallback);

export const CLUSTER = or(process.env.NEXT_PUBLIC_CLUSTER, "devnet") as Cluster;
/** Static endpoint: NEXT_PUBLIC_RPC_URL, else the local fork or the public devnet RPC. */
export const RPC_URL = or(process.env.NEXT_PUBLIC_RPC_URL, CLUSTER === "localnet" ? "http://127.0.0.1:8899" : "https://api.devnet.solana.com");

let resolved: Promise<string> | null = null;
/**
 * The endpoint the browser should use. On devnet, when the site's Worker has a HELIUS_API_KEY secret, that is
 * the same-origin /api/rpc relay (app/worker/api.ts), so the key never reaches the browser. Otherwise the
 * public devnet RPC directly: it refuses requests from server IPs, so it can't sit behind the relay.
 */
export function resolveRpcUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_RPC_URL || CLUSTER !== "devnet" || typeof window === "undefined") return Promise.resolve(RPC_URL);
  const base = or(process.env.NEXT_PUBLIC_API_BASE, window.location.origin);
  resolved ??= Promise.race([
    fetch(`${base}/api/health`)
      .then((r) => r.json() as Promise<{ rpc?: string }>)
      .then((h) => (h.rpc === "helius" ? `${base}/api/rpc` : RPC_URL)),
    new Promise<string>((r) => setTimeout(() => r(RPC_URL), 2500)),
  ]).catch(() => RPC_URL);
  return resolved;
}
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
