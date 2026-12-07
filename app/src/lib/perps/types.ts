import type { Connection, PublicKey, Transaction, TransactionInstruction, VersionedTransaction } from "@solana/web3.js";

/** Minimal wallet shape (wallet-adapter or a Keypair wrapper). Signing happens outside the venue. */
export interface WalletLike {
  publicKey: PublicKey;
  signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T>;
  signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]>;
}

export interface Market {
  symbol: string; // e.g. "SOL-PERP"
  marketIndex: number;
}

export interface Position {
  market: string;
  marketIndex: number;
  side: "long" | "short";
  /** Base size, 1e9 precision, always positive. */
  size: bigint;
  /** Average entry price in USD (display only). */
  entryPrice: number;
  /** Unrealized PnL incl. funding, quote base units. */
  unrealizedPnl: bigint;
}

/**
 * A perps venue MORROW can save profit from. Only `lib/perps/*` may import a venue SDK.
 * Every builder returns raw instructions so MORROW can compose one transaction.
 */
export interface PerpsVenue {
  name: string;
  init(wallet: WalletLike, connection: Connection): Promise<void>;
  /** Re-read venue state (markets, oracles, user account). */
  refresh(): Promise<void>;
  /** Instructions to create the trading account; empty if it already exists. */
  ensureAccount(): Promise<TransactionInstruction[]>;
  hasAccount(): Promise<boolean>;
  depositCollateral(amount: bigint): Promise<TransactionInstruction[]>;
  openPosition(p: { market: string; side: "long" | "short"; size: bigint }): Promise<TransactionInstruction[]>;
  /** size omitted = full close. */
  closePosition(p: { market: string; size?: bigint }): Promise<TransactionInstruction[]>;
  getPositions(): Promise<Position[]>;
  /**
   * Cumulative realized net PnL (after fees and funding), quote base units, as MORROW's
   * `allocate` will read it after `buildWithdrawIx`'s settle step runs in the same transaction.
   */
  getCumulativeRealizedPnl(): Promise<bigint>;
  /** Max amount of the quote asset withdrawable now without borrowing. */
  getFreeCollateral(): Promise<bigint>;
  /** Deposited quote collateral (signed, base units). */
  getCollateral(): Promise<bigint>;
  /** [settle realized PnL, withdraw `amount` to `destinationAta`]. */
  buildWithdrawIx(amount: bigint, destinationAta: PublicKey): Promise<TransactionInstruction[]>;
  quoteMint(): PublicKey;
  quoteDecimals(): number;
  /** Mode A: the account MORROW's program reads realized PnL from. */
  pnlAccount(): PublicKey;
  markets(): Market[];
  /** Oracle price in USD for display. */
  markPrice(market: string): number | null;
  /** Test-token faucet for the quote asset, where the venue has one (Velocity devnet). */
  faucetIxs?(amount: bigint): Promise<TransactionInstruction[]>;
  /**
   * Instructions that post fresh signed oracle prices on-chain, to put at the front of a trade transaction
   * (after `precedingIxCount` instructions such as a compute-budget instruction). Empty when unavailable.
   */
  freshOracleIxs?(precedingIxCount: number): Promise<TransactionInstruction[]>;
  /** When the market's oracle was last published (ms since epoch), if the venue can tell. */
  oraclePublishedAt?(market: string): Promise<number | null>;
}
