import { Keypair, Transaction, VersionedTransaction } from "@solana/web3.js";
import type { WalletLike } from "./perps/types";

/** Keypair-backed wallet (scripts, localnet demo wallets). Never use with funded mainnet keys. */
export class KeypairWallet implements WalletLike {
  constructor(readonly payer: Keypair) {}
  get publicKey() {
    return this.payer.publicKey;
  }
  async signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T> {
    if (tx instanceof VersionedTransaction) tx.sign([this.payer]);
    else tx.partialSign(this.payer);
    return tx;
  }
  async signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]> {
    return Promise.all(txs.map((t) => this.signTransaction(t)));
  }
}
