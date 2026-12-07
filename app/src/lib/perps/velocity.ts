/**
 * VelocityVenue: the only module that imports `@velocity-exchange/sdk`.
 * Uses only APIs confirmed in docs/VELOCITY_SDK_NOTES.md.
 */
import {
  Connection,
  PublicKey,
  TransactionInstruction,
} from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Buffer } from "buffer"; // explicit: the browser global polyfill lacks readUint8, which decodeUser uses
import * as sdk from "@velocity-exchange/sdk";
import type { Market, PerpsVenue, Position, WalletLike } from "./types";

const { BN } = sdk;
type BNType = InstanceType<typeof BN>;
const big = (b: BNType | number) => BigInt(b.toString());
const toBN = (b: bigint) => new BN(b.toString());
const QUOTE_SPOT_INDEX = 0;
const SUB_ACCOUNT = 0;
const VELOCITY_DEVNET_FAUCET = new PublicKey("V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB");
const LAZER_DISC = Buffer.from([159, 7, 161, 249, 34, 81, 121, 133]);

/**
 * Publish time (ms) of a Velocity market's Pyth Lazer oracle account: discriminator, i64 price,
 * u64 publish time in microseconds. Needs no wallet. Null if the account isn't a Lazer oracle.
 */
export async function velocityOraclePublishedAt(connection: Connection, market: string, env: sdk.VelocityEnv = "devnet"): Promise<number | null> {
  const m = sdk.configs[env].PERP_MARKETS.find((x) => x.symbol === market);
  if (!m) return null;
  const info = await connection.getAccountInfo(m.oracle);
  if (!info || info.data.length < 24 || !Buffer.from(info.data.subarray(0, 8)).equals(LAZER_DISC)) return null;
  return Number(Buffer.from(info.data).readBigUInt64LE(16) / 1000n);
}

export interface VelocityVenueOptions {
  env?: sdk.VelocityEnv;
  /** Authorities whose resting orders are offered as makers to taker orders (e.g. the localnet house maker). */
  makerAuthorities?: PublicKey[];
  /** Polling interval for the account loader, ms. */
  pollMs?: number;
  /**
   * Source of Pyth-signed (Pyth Pro / Lazer) updates for the given feed ids, e.g. the site's /api/pyth/update.
   * When set, trades post fresh prices in the same transaction (Velocity's permissionless
   * postPythLazerOracleUpdate), so they fill even when nobody else is pushing the devnet oracles.
   */
  oracleUpdate?: (feedIds: number[]) => Promise<{ feedIds: number[]; hex: string } | null>;
}

export class VelocityVenue implements PerpsVenue {
  name = "Velocity";
  private client!: sdk.VelocityClient;
  private wallet!: WalletLike;
  private connection!: Connection;
  private env: sdk.VelocityEnv;
  private cfg: sdk.VelocityConfig;
  private makers: PublicKey[];
  private pollMs: number;
  private oracleUpdate?: VelocityVenueOptions["oracleUpdate"];

  constructor(opts: VelocityVenueOptions = {}) {
    this.env = opts.env ?? "devnet";
    this.cfg = sdk.configs[this.env];
    this.makers = opts.makerAuthorities ?? [];
    this.pollMs = opts.pollMs ?? 2000;
    this.oracleUpdate = opts.oracleUpdate;
  }

  /** Lazer feed ids of every perp market plus the quote (collateral) oracle, so margin checks see fresh prices too. */
  private feedIds(): number[] {
    const ids = [...this.cfg.PERP_MARKETS, this.cfg.SPOT_MARKETS[QUOTE_SPOT_INDEX]].map((m) => m.pythLazerId).filter((x): x is number => x != null);
    return [...new Set(ids)];
  }

  async freshOracleIxs(precedingIxCount: number): Promise<TransactionInstruction[]> {
    if (!this.oracleUpdate) return [];
    const u = await this.oracleUpdate(this.feedIds());
    if (!u) return [];
    // [ed25519 verify, post update]; the verify instruction points at the update, which follows it.
    return this.client.getPostPythLazerOracleUpdateIxs(u.feedIds, u.hex, [], precedingIxCount + 1);
  }

  async init(wallet: WalletLike, connection: Connection): Promise<void> {
    this.wallet = wallet;
    this.connection = connection;
    const perp = this.cfg.PERP_MARKETS;
    const spot = this.cfg.SPOT_MARKETS;
    this.client = new sdk.VelocityClient({
      connection,
      wallet: wallet as unknown as sdk.IWallet,
      env: this.env,
      txVersion: "legacy",
      skipLoadUsers: true, // avoids getProgramAccounts; we add sub-account 0 explicitly
      perpMarketIndexes: perp.map((m) => m.marketIndex),
      spotMarketIndexes: spot.map((m) => m.marketIndex),
      oracleInfos: [
        ...perp.map((m) => ({ publicKey: m.oracle, source: m.oracleSource })),
        ...spot.map((m) => ({ publicKey: m.oracle, source: m.oracleSource })),
      ],
      accountSubscription: { type: "polling", accountLoader: new sdk.BulkAccountLoader(connection, "confirmed", this.pollMs) },
    });
    if (!(await this.client.subscribe())) throw new Error("Velocity: failed to subscribe to market accounts");
    await this.loadUser();
  }

  private async loadUser(): Promise<boolean> {
    if (this.hasUserLoaded()) return true;
    const info = await this.connection.getAccountInfo(this.pnlAccount());
    if (!info) return false;
    await this.client.addUser(SUB_ACCOUNT);
    return true;
  }

  private hasUserLoaded(): boolean {
    try {
      this.client.getUser(SUB_ACCOUNT);
      return true;
    } catch {
      return false;
    }
  }

  private user(): sdk.User {
    return this.client.getUser(SUB_ACCOUNT);
  }

  async refresh(): Promise<void> {
    await this.client.fetchAccounts();
    if (await this.loadUser()) await this.user().fetchAccounts();
  }

  async hasAccount(): Promise<boolean> {
    return this.loadUser();
  }

  async ensureAccount(): Promise<TransactionInstruction[]> {
    if (await this.hasAccount()) return [];
    const [ixs] = await this.client.getInitializeUserAccountIxs(SUB_ACCOUNT);
    return ixs;
  }

  private ownerAta(): PublicKey {
    return getAssociatedTokenAddressSync(this.quoteMint(), this.wallet.publicKey, true);
  }

  async depositCollateral(amount: bigint): Promise<TransactionInstruction[]> {
    if (!(await this.hasAccount())) {
      const { ixs } = await this.client.createInitializeUserAccountAndDepositCollateralIxs(toBN(amount), this.ownerAta(), QUOTE_SPOT_INDEX, SUB_ACCOUNT);
      return ixs;
    }
    const r = await this.client.getDepositTxnIx(toBN(amount), QUOTE_SPOT_INDEX, this.ownerAta(), SUB_ACCOUNT, false);
    return Array.isArray(r) ? r : [r];
  }

  private marketIndex(symbol: string): number {
    const m = this.cfg.PERP_MARKETS.find((x) => x.symbol === symbol);
    if (!m) throw new Error(`Unknown market ${symbol}`);
    return m.marketIndex;
  }

  /** Resting orders of the configured makers on the opposite side, for place-and-take. */
  private async makerInfos(marketIndex: number, takerDirection: "long" | "short"): Promise<sdk.MakerInfo[]> {
    const out: sdk.MakerInfo[] = [];
    for (const authority of this.makers) {
      const maker = sdk.getUserAccountPublicKeySync(new PublicKey(this.cfg.VELOCITY_PROGRAM_ID), authority, 0);
      const info = await this.connection.getAccountInfo(maker);
      if (!info) continue;
      const makerUserAccount = sdk.decodeUser(Buffer.from(info.data));
      const wantMakerSide = takerDirection === "long" ? "short" : "long";
      const orders = makerUserAccount.orders.filter(
        (o) => sdk.isVariant(o.status, "open") && o.marketIndex === marketIndex && sdk.isVariant(o.direction, wantMakerSide),
      );
      if (!orders.length) continue;
      // best price for the taker
      orders.sort((a, b) => (takerDirection === "long" ? a.price.cmp(b.price) : b.price.cmp(a.price)));
      out.push({
        maker,
        makerStats: sdk.getUserStatsAccountPublicKey(new PublicKey(this.cfg.VELOCITY_PROGRAM_ID), authority),
        makerUserAccount,
        order: orders[0],
      });
    }
    return out;
  }

  private async takeIx(marketIndex: number, side: "long" | "short", size: bigint, reduceOnly: boolean): Promise<TransactionInstruction[]> {
    const params = sdk.getMarketOrderParams({
      marketIndex,
      direction: side === "long" ? sdk.PositionDirection.LONG : sdk.PositionDirection.SHORT,
      baseAssetAmount: toBN(size),
      reduceOnly,
    });
    const makers = await this.makerInfos(marketIndex, side);
    return [await this.client.getPlaceAndTakePerpOrderIx(params, makers.length ? makers : undefined)];
  }

  async openPosition(p: { market: string; side: "long" | "short"; size: bigint }): Promise<TransactionInstruction[]> {
    return this.takeIx(this.marketIndex(p.market), p.side, p.size, false);
  }

  async closePosition(p: { market: string; size?: bigint }): Promise<TransactionInstruction[]> {
    const idx = this.marketIndex(p.market);
    const pos = this.user().getPerpPosition(idx);
    if (!pos || pos.baseAssetAmount.isZero()) throw new Error(`No open ${p.market} position`);
    const base = big(pos.baseAssetAmount);
    const abs = base < 0n ? -base : base;
    const size = p.size && p.size < abs ? p.size : abs;
    return this.takeIx(idx, base > 0n ? "short" : "long", size, true);
  }

  async getPositions(): Promise<Position[]> {
    if (!(await this.hasAccount())) return [];
    const u = this.user();
    return u
      .getActivePerpPositions()
      .filter((p) => !p.baseAssetAmount.isZero())
      .map((p) => {
        const base = big(p.baseAssetAmount);
        const abs = base < 0n ? -base : base;
        const entry = Math.abs(Number(big(p.quoteEntryAmount))) / 1e6 / (Number(abs) / 1e9);
        const m = this.cfg.PERP_MARKETS.find((x) => x.marketIndex === p.marketIndex);
        return {
          market: m?.symbol ?? `PERP-${p.marketIndex}`,
          marketIndex: p.marketIndex,
          side: base > 0n ? "long" : "short",
          size: abs,
          entryPrice: entry,
          unrealizedPnl: big(u.getUnrealizedPNL(true, p.marketIndex)),
        } satisfies Position;
      });
  }

  /** PnL realized by closed positions but not yet settled into collateral (what settle will add). */
  private unsettledFlat(): { total: bigint; markets: number[] } {
    let total = 0n;
    const markets: number[] = [];
    for (const p of this.user().getUserAccount()!.perpPositions) {
      if (p.baseAssetAmount.isZero() && !p.quoteAssetAmount.isZero()) {
        total += big(p.quoteAssetAmount);
        markets.push(p.marketIndex);
      }
    }
    return { total, markets };
  }

  async getCumulativeRealizedPnl(): Promise<bigint> {
    if (!(await this.hasAccount())) return 0n;
    return big(this.user().getUserAccount()!.settledPerpPnl) + this.unsettledFlat().total;
  }

  async getFreeCollateral(): Promise<bigint> {
    if (!(await this.hasAccount())) return 0n;
    const limit = big(this.user().getWithdrawalLimit(QUOTE_SPOT_INDEX, true));
    const pending = this.unsettledFlat().total;
    return limit + (pending > 0n ? pending : 0n);
  }

  async getCollateral(): Promise<bigint> {
    if (!(await this.hasAccount())) return 0n;
    return big(this.user().getTokenAmount(QUOTE_SPOT_INDEX));
  }

  async buildWithdrawIx(amount: bigint, destinationAta: PublicKey): Promise<TransactionInstruction[]> {
    const ixs: TransactionInstruction[] = [
      createAssociatedTokenAccountIdempotentInstruction(this.wallet.publicKey, destinationAta, this.wallet.publicKey, this.quoteMint()),
    ];
    const { markets } = this.unsettledFlat();
    if (markets.length) {
      // Settle requires the AMM to be updated in the same slot when oracle and TWAP diverge.
      ixs.push(await this.client.getUpdateAMMsIx(markets));
      const userPk = this.pnlAccount();
      for (const m of markets) ixs.push(await this.client.settlePNLIx(userPk, this.user().getUserAccount()!, m));
    }
    ixs.push(await this.client.getWithdrawIx(toBN(amount), QUOTE_SPOT_INDEX, destinationAta, true, SUB_ACCOUNT));
    return ixs;
  }

  quoteMint(): PublicKey {
    return new PublicKey(this.cfg.QUOTE_MINT_ADDRESS);
  }

  quoteDecimals(): number {
    return this.client.getSpotMarketAccount(QUOTE_SPOT_INDEX)?.decimals ?? 6;
  }

  pnlAccount(): PublicKey {
    return sdk.getUserAccountPublicKeySync(new PublicKey(this.cfg.VELOCITY_PROGRAM_ID), this.wallet.publicKey, SUB_ACCOUNT);
  }

  markets(): Market[] {
    return this.cfg.PERP_MARKETS.map((m) => ({ symbol: m.symbol, marketIndex: m.marketIndex }));
  }

  markPrice(market: string): number | null {
    try {
      const d = this.client.getOracleDataForPerpMarket(this.marketIndex(market));
      return Number(d.price.toString()) / 1e6;
    } catch {
      return null;
    }
  }

  /** Velocity devnet's permissionless dUSDT faucet (createAssociatedTokenAccountAndMintToInstructions). */
  async faucetIxs(amount: bigint): Promise<TransactionInstruction[]> {
    if (this.env !== "devnet") throw new Error("The dUSDT faucet exists on devnet only");
    const faucet = new sdk.TokenFaucet(this.connection, this.wallet as unknown as sdk.IWallet, VELOCITY_DEVNET_FAUCET, this.quoteMint());
    const [, createAta, mintTo] = await faucet.createAssociatedTokenAccountAndMintToInstructions(this.wallet.publicKey, toBN(amount));
    return [createAta, mintTo];
  }

  async oraclePublishedAt(market: string): Promise<number | null> {
    return velocityOraclePublishedAt(this.connection, market, this.env);
  }

  async unsubscribe(): Promise<void> {
    await this.client.unsubscribe();
  }
}
