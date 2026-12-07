/**
 * Devnet trade check: open and close a small SOL-PERP position on Velocity devnet, posting a fresh
 * Pyth Pro (Lazer) signed price in each transaction, exactly as the app does.
 * Devnet only. The keypair is read from a path in env and never printed; the Pyth token is read from env.
 *
 *   DEPLOYER_KEYPAIR=/path/wallet.json PYTH_API_KEY=... npx tsx scripts/devnet-trade.ts
 */
import fs from "node:fs";
import { Connection, Keypair, type TransactionInstruction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { VelocityVenue } from "../src/lib/perps/velocity";
import { KeypairWallet } from "../src/lib/wallet";
import { buildTx, signSendConfirm } from "../src/lib/tx";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
const PYTH = "https://pyth-lazer-0.dourolabs.app/v1/latest_price";
const usd = (v: bigint) => `$${(Number(v) / 1e6).toFixed(4)}`;

async function pythUpdate(feedIds: number[]) {
  const r = await fetch(PYTH, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.PYTH_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ priceFeedIds: feedIds, properties: ["price", "bestAskPrice", "bestBidPrice", "exponent", "feedUpdateTimestamp"], formats: ["solana"], jsonBinaryEncoding: "hex", parsed: true, channel: "fixed_rate@200ms" }),
  });
  if (!r.ok) throw new Error(`Pyth ${r.status} ${await r.text()}`);
  const d = (await r.json()) as { solana: { data: string }; parsed: { priceFeeds: { priceFeedId: number }[] } };
  return { feedIds: d.parsed.priceFeeds.map((p) => p.priceFeedId), hex: d.solana.data };
}

async function main() {
  if (!process.env.DEPLOYER_KEYPAIR || !process.env.PYTH_API_KEY) throw new Error("set DEPLOYER_KEYPAIR and PYTH_API_KEY");
  const conn = new Connection(RPC, "confirmed");
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.DEPLOYER_KEYPAIR, "utf8"))));
  const wallet = new KeypairWallet(kp);
  const venue = new VelocityVenue({ env: "devnet", pollMs: 3000, oracleUpdate: pythUpdate });
  await venue.init(wallet, conn);
  const send = async (label: string, ixs: TransactionInstruction[], fresh: boolean) => {
    const oracle = fresh ? await venue.freshOracleIxs(1) : [];
    const tx = await buildTx(conn, kp.publicKey, [...oracle, ...ixs], 1_000_000);
    const size = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).length;
    const sig = await signSendConfirm(conn, wallet, tx);
    console.log(`OK    ${label} (${size} bytes): ${sig}`);
    await new Promise((r) => setTimeout(r, 2500));
    await venue.refresh();
    return sig;
  };

  const ata = getAssociatedTokenAddressSync(venue.quoteMint(), kp.publicKey, true);
  const bal = await conn.getTokenAccountBalance(ata).then((b) => BigInt(b.value.amount)).catch(() => 0n);
  console.log(`INFO  wallet dUSDT ${usd(bal)}, collateral ${usd(await venue.getCollateral())}`);
  if (bal < 100_000_000n && venue.faucetIxs) await send("dUSDT faucet 1,000", await venue.faucetIxs(1_000_000_000n), false);
  if ((await venue.getCollateral()) < 50_000_000n) await send("deposit 200 dUSDT", [...(await venue.ensureAccount()), ...(await venue.depositCollateral(200_000_000n))], false);

  const pnl0 = await venue.getCumulativeRealizedPnl();
  console.log(`INFO  realized PnL before ${usd(pnl0)}, SOL mark ${venue.markPrice("SOL-PERP")}`);
  await send("open long 0.1 SOL-PERP", await venue.openPosition({ market: "SOL-PERP", side: "long", size: 100_000_000n }), true);
  console.log(`INFO  positions`, (await venue.getPositions()).map((p) => `${p.market} ${p.side} ${Number(p.size) / 1e9} @ ${p.entryPrice.toFixed(4)}`));
  console.log(`INFO  SOL mark after post ${venue.markPrice("SOL-PERP")}`);
  await send("close SOL-PERP", await venue.closePosition({ market: "SOL-PERP" }), true);
  const pnl1 = await venue.getCumulativeRealizedPnl();
  console.log(`INFO  realized PnL after ${usd(pnl1)} (change ${usd(pnl1 - pnl0)})`);
  await venue.unsubscribe();
  process.exit(0);
}

main().catch((e) => {
  console.error("FAILED:", e.message);
  if (e.logs?.length) console.error(e.logs.slice(-15).join("\n"));
  process.exit(1);
});
