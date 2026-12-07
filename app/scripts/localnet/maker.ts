/**
 * House maker: a Velocity account on the localnet that keeps a post-only bid and ask around the
 * controlled oracle price, so taker orders from the app have a counterparty. The forked AMM
 * declines to fill (see docs/VELOCITY_SDK_NOTES.md), so this replaces the off-chain keepers and
 * market makers that would exist on a live venue. It talks to the localnet through plain RPC.
 */
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import * as sdk from "@velocity-exchange/sdk";

const { BN } = sdk;

export interface MakerOptions {
  rpcUrl: string;
  marketIndex: number;
  /** Half-spread in basis points around the oracle. */
  halfSpreadBps: number;
  /** Quote size per side, in base units (1e9). */
  size: bigint;
  /** Price the oracle is at now (USD). */
  oraclePrice: () => number;
  /** Quote collateral to deposit, base units. */
  deposit: bigint;
  /** Funds the maker wallet with SOL and quote tokens (localnet backdoor). */
  fund: (owner: PublicKey, quote: bigint) => Promise<PublicKey>;
}

export class HouseMaker {
  readonly keypair = Keypair.generate();
  private client!: sdk.VelocityClient;
  private user!: sdk.User;
  private busy = false;
  lastQuote: { bid: number; ask: number } | null = null;

  constructor(private o: MakerOptions) {}

  get authority() {
    return this.keypair.publicKey;
  }

  async start() {
    const cfg = sdk.configs.devnet;
    const connection = new Connection(this.o.rpcUrl, "confirmed");
    const perp = cfg.PERP_MARKETS.filter((m) => m.marketIndex === this.o.marketIndex);
    const spot = cfg.SPOT_MARKETS.slice(0, 2);
    this.client = new sdk.VelocityClient({
      connection,
      wallet: new sdk.Wallet(this.keypair),
      env: "devnet",
      txVersion: "legacy",
      skipLoadUsers: true,
      perpMarketIndexes: perp.map((m) => m.marketIndex),
      spotMarketIndexes: spot.map((m) => m.marketIndex),
      oracleInfos: [...perp, ...spot].map((m) => ({ publicKey: m.oracle, source: m.oracleSource })),
      accountSubscription: { type: "polling", accountLoader: new sdk.BulkAccountLoader(connection, "confirmed", 1000) },
    });
    await this.client.subscribe();
    const ata = await this.o.fund(this.authority, this.o.deposit);
    const { ixs } = await this.client.createInitializeUserAccountAndDepositCollateralIxs(new BN(this.o.deposit.toString()), ata, 0, 0);
    await this.client.sendTransaction(await this.client.buildTransaction(ixs), [], this.client.opts);
    await this.client.addUser(0);
    this.user = this.client.getUser(0);
    await this.user.fetchAccounts();
    await this.requote(true);
  }

  private priceBN(usd: number, roundUp: boolean) {
    const tick = BigInt(this.client.getPerpMarketAccount(this.o.marketIndex)!.orderTickSize.toString()) || 1n;
    const raw = BigInt(Math.round(usd * 1e6));
    const q = roundUp ? ((raw + tick - 1n) / tick) * tick : (raw / tick) * tick;
    return new BN(q.toString());
  }

  /** Cancel and re-post both sides if the oracle moved or a side was (partly) filled. */
  async requote(force = false) {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.client.fetchAccounts();
      await this.user.fetchAccounts();
      const px = this.o.oraclePrice();
      const bid = this.priceBN(px * (1 - this.o.halfSpreadBps / 10_000), false);
      const ask = this.priceBN(px * (1 + this.o.halfSpreadBps / 10_000), true);
      const size = new BN(this.o.size.toString());
      const open = this.user.getOpenOrders().filter((o) => o.marketIndex === this.o.marketIndex);
      const side = (dir: "long" | "short", price: InstanceType<typeof BN>) =>
        open.find((o) => sdk.isVariant(o.direction, dir) && o.price.eq(price) && o.baseAssetAmount.sub(o.baseAssetAmountFilled).gte(size.divn(2)));
      if (!force && side("long", bid) && side("short", ask)) return;
      const params = [
        sdk.getLimitOrderParams({ marketIndex: this.o.marketIndex, direction: sdk.PositionDirection.LONG, baseAssetAmount: size, price: bid, postOnly: sdk.PostOnlyParams.MUST_POST_ONLY }),
        sdk.getLimitOrderParams({ marketIndex: this.o.marketIndex, direction: sdk.PositionDirection.SHORT, baseAssetAmount: size, price: ask, postOnly: sdk.PostOnlyParams.MUST_POST_ONLY }),
      ];
      const ixs = [
        await this.client.getUpdateAMMsIx([this.o.marketIndex]),
        await this.client.getCancelOrdersIx(sdk.MarketType.PERP, this.o.marketIndex, null),
        await this.client.getPlaceOrdersIx(params),
      ];
      await this.client.sendTransaction(await this.client.buildTransaction(ixs), [], this.client.opts);
      this.lastQuote = { bid: Number(bid.toString()) / 1e6, ask: Number(ask.toString()) / 1e6 };
    } catch (e) {
      const err = e as Error & { logs?: string[] };
      console.error("[maker] requote failed:", err.message, (err.logs ?? []).filter((l) => /Error|error|failed/.test(l)).join("\n  "));
    } finally {
      this.busy = false;
    }
  }
}
