/**
 * Localnet-only demo wallets (Daniel, Maya, Grandma). Keys are generated in the browser on first
 * use and kept in localStorage; they hold nothing outside the in-memory localnet and are never
 * shown or committed. Not offered on devnet, where a real wallet (Phantom, Solflare...) is used.
 */
import { Keypair } from "@solana/web3.js";
import { KeypairWallet } from "./wallet";

export const DEV_WALLET_NAMES = ["Daniel", "Maya", "Grandma"] as const;
export type DevWalletName = (typeof DEV_WALLET_NAMES)[number];

const key = (n: string) => `morrow.localnet.devwallet.${n}`;

export function devWallet(name: DevWalletName): KeypairWallet {
  const stored = localStorage.getItem(key(name));
  let kp: Keypair;
  if (stored) kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored)));
  else {
    kp = Keypair.generate();
    localStorage.setItem(key(name), JSON.stringify(Array.from(kp.secretKey)));
  }
  return new KeypairWallet(kp);
}

/** The localnet restarts empty, so wallets can be reset to fresh keys. */
export function resetDevWallets() {
  for (const n of DEV_WALLET_NAMES) localStorage.removeItem(key(n));
}

/**
 * Devnet test wallet: a key generated in this browser and kept in localStorage, so anyone can try every
 * feature without installing a wallet. Devnet only (test SOL and test dollars); never offered on mainnet.
 */
export const TEST_WALLET = "Test wallet" as const;
const TEST_KEY = "morrow.devnet.testwallet";

export function testWallet(): KeypairWallet {
  const stored = localStorage.getItem(TEST_KEY);
  let kp: Keypair;
  if (stored) kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored)));
  else {
    kp = Keypair.generate();
    localStorage.setItem(TEST_KEY, JSON.stringify(Array.from(kp.secretKey)));
  }
  return new KeypairWallet(kp);
}
