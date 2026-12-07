/**
 * Spec §10 demo, end to end, through the same libraries the UI uses (VelocityVenue, MorrowClient,
 * buildAllocationTx). Runs against the localnet (`npm run localnet`), which uses Velocity's real
 * program with a controlled oracle. Prints every signature and writes them to .localnet/demo-run.json.
 *
 *   npm run demo:e2e
 *
 * Env: NEXT_PUBLIC_RPC_URL (default http://127.0.0.1:8899), SIZE_SOL (default 400), MOVE (default 0.04).
 */
import fs from "node:fs";
import path from "node:path";
import { Connection, Keypair, PublicKey, type TransactionInstruction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { VelocityVenue } from "../src/lib/perps/velocity";
import { MorrowClient, withdrawBlockReason, type Vault } from "../src/lib/morrow/client";
import { buildAllocationTx, previewAllocation } from "../src/lib/allocation/buildAllocationTx";
import { localnet } from "../src/lib/localnet";
import { KeypairWallet } from "../src/lib/wallet";
import { buildTx, programErrorFromLogs, signSendConfirm, TxFailed } from "../src/lib/tx";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8899";
const SIZE = BigInt(process.env.SIZE_SOL || 400) * 1_000_000_000n;
const MOVE = Number(process.env.MOVE || 0.04);
const usd = (x: bigint) => `$${(Number(x) / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
const YEAR = 365 * 24 * 3600;

const run: { step: string; signature?: string; note?: string }[] = [];
const log = (step: string, signature?: string, note?: string) => {
  run.push({ step, signature, note });
  console.log(`\n[${run.length}] ${step}${signature ? `\n    sig ${signature}` : ""}${note ? `\n    ${note}` : ""}`);
};

async function main() {
  const connection = new Connection(RPC, "confirmed");
  const info = await localnet.info(RPC);
  const morrow = new MorrowClient(connection, new PublicKey(info.morrowProgram));
  const daniel = new KeypairWallet(Keypair.generate());
  const maya = new KeypairWallet(Keypair.generate());
  const grandma = new KeypairWallet(Keypair.generate());
  const venue = new VelocityVenue({ env: "devnet", makerAuthorities: [new PublicKey(info.maker)], pollMs: 500 });
  const send = async (w: KeypairWallet, ixs: TransactionInstruction[], cu = 1_000_000) => signSendConfirm(connection, w, await buildTx(connection, w.publicKey, ixs, cu));
  const now = async () => (await localnet.info(RPC)).unixTimestamp;
  let px = info.prices["SOL-PERP"];
  console.log(`localnet: SOL-PERP oracle $${px}, house maker ${info.maker}, MORROW ${info.morrowProgram}`);

  // 1. Fresh wallet, funded, collateral deposited to Velocity.
  for (const [w, sol, q] of [[daniel, 10, 20_000], [maya, 1, 0], [grandma, 1, 500]] as const) await localnet.fund(RPC, w.publicKey.toBase58(), sol, q);
  await venue.init(daniel, connection);
  const mint = venue.quoteMint();
  const sig1 = await send(daniel, await venue.depositCollateral(10_000_000_000n));
  await venue.refresh();
  log("1. Daniel deposits 10,000 dUSDT collateral to Velocity (creates his Velocity account)", sig1, `collateral ${usd(await venue.getCollateral())}`);

  // 2. Onboard.
  const sig2 = await send(daniel, [await morrow.initUser(daniel.publicKey, mint, venue.pnlAccount())]);
  let cfg = (await morrow.fetchUserConfig(daniel.publicKey))!;
  log("2. init_user", sig2, `HWM = Velocity settled PnL at onboarding = ${usd(cfg.highWaterMark)}`);

  // 3-4. Vaults.
  const t = await now();
  const vaults = [
    { name: "Maya's Future", purpose: "child", mode: "beneficiary", beneficiary: maya.publicKey, unlockTs: t + 16 * YEAR },
    { name: "Property", purpose: "home", mode: "timeLocked", beneficiary: null, unlockTs: t + 5 * YEAR },
    { name: "Personal savings", purpose: "savings", mode: "flexible", beneficiary: null, unlockTs: 0 },
  ] as const;
  for (const [i, v] of vaults.entries()) {
    const sig = await send(daniel, [await morrow.createVault(daniel.publicKey, mint, i, v)]);
    log(`${i === 0 ? 3 : 4}. create_vault "${v.name}" (${v.mode})`, sig);
  }

  // 5. Splits 10 / 10 / 5.
  const sig5 = await send(daniel, [await morrow.setSplits(daniel.publicKey, [{ vaultId: 0, bps: 1000 }, { vaultId: 1, bps: 1000 }, { vaultId: 2, bps: 500 }])]);
  log("5. set_splits 10% / 10% / 5%", sig5);

  const trade = async (label: string, move: number) => {
    await venue.refresh();
    const open = await send(daniel, await venue.openPosition({ market: "SOL-PERP", side: "long", size: SIZE }));
    await venue.refresh();
    const pos = (await venue.getPositions())[0];
    log(`${label}: open ${Number(SIZE) / 1e9} SOL long`, open, `entry ~$${pos?.entryPrice.toFixed(4)}`);
    px = +(px * (1 + move)).toFixed(4);
    await localnet.setPrice(RPC, "SOL-PERP", px);
    await new Promise((r) => setTimeout(r, 1500)); // let the polling loaders see the new oracle
    await venue.refresh();
    const close = await send(daniel, await venue.closePosition({ market: "SOL-PERP" }));
    await venue.refresh();
    log(`${label}: oracle -> $${px}, close`, close, `realized PnL (settled + pending settle) ${usd(await venue.getCumulativeRealizedPnl())}`);
  };

  const allocateNow = async (label: string) => {
    await venue.refresh();
    cfg = (await morrow.fetchUserConfig(daniel.publicKey))!;
    const p = (await previewAllocation(venue, cfg))!;
    if (p.blocked) {
      log(`${label}: no prompt`, undefined, `${p.blocked} (PnL ${usd(p.cumulativePnl)}, HWM ${usd(p.highWaterMark)})`);
      return null;
    }
    const tx = await buildAllocationTx({ connection, venue, morrow, owner: daniel.publicKey, preview: p });
    const sig = await signSendConfirm(connection, daniel, tx);
    const after = await morrow.fetchUserConfig(daniel.publicKey);
    const ev = (await connection.getTransaction(sig, { maxSupportedTransactionVersion: 0 }))!.meta!.logMessages!;
    const names = morrow.parseEvents(ev).map((e) => e.name);
    log(
      `${label}: prompt "Save ${usd(p.plan.total)} of ${usd(p.plan.eligible)}?" confirmed: settle + withdraw + allocate in ONE transaction (${tx.instructions.length} instructions)`,
      sig,
      `amounts ${p.plan.amounts.map(usd).join(" / ")}; kept in trading ${usd(p.keptInTrading)}; HWM ${usd(p.highWaterMark)} -> ${usd(after!.highWaterMark)}; events ${names.join(", ")}`,
    );
    return sig;
  };

  // 6-7. Win, then one-tap allocation.
  await trade("6. win", MOVE);
  await allocateNow("7.");

  // 8. Vault balances and history.
  let vs = await morrow.fetchVaults(daniel.publicKey, 3);
  for (const v of vs) {
    const h = await morrow.fetchVaultHistory(v.address);
    log(`8. vault "${v.name}" balance ${usd(v.balance)}`, undefined, `history: ${h.map((e) => `${e.kind} ${usd(e.amount)}`).join(", ")}`);
  }

  // Grandma's third-party deposit into Maya's Future.
  const sigG = await send(grandma, [await morrow.deposit(grandma.publicKey, vs[0], 50_000_000n)]);
  log("8b. Grandma deposits $50 into Maya's Future", sigG);

  // 9. Owner can't withdraw from Maya's Future; beneficiary can't yet.
  vs = await morrow.fetchVaults(daniel.publicKey, 3);
  const mayasFuture: Vault = vs[0];
  for (const [who, w] of [["owner Daniel", daniel], ["beneficiary Maya", maya]] as const) {
    const ui = withdrawBlockReason(mayasFuture, w.publicKey, await now());
    try {
      const tx = await buildTx(connection, w.publicKey, [await morrow.withdraw(w.publicKey, mayasFuture, 1_000_000n)]);
      await signSendConfirm(connection, w, tx, { skipPreflight: true });
      throw new Error(`${who} withdrew from Maya's Future: rule broken`);
    } catch (e) {
      if (!(e instanceof TxFailed)) throw e;
      log(`9. ${who} tries to withdraw from Maya's Future: rejected on-chain`, e.signature, `program error ${programErrorFromLogs(e.logs)}; UI says "${ui}"`);
    }
  }

  // 10. Loss gives no prompt; recovery offers only profit above the HWM.
  await trade("10a. loss", -MOVE / 2);
  await allocateNow("10b. after the loss");
  await trade("10c. recovery", MOVE);
  await allocateNow("10d. after recovery (only the part above the HWM)");

  vs = await morrow.fetchVaults(daniel.publicKey, 3);
  log("final balances", undefined, vs.map((v) => `${v.name} ${usd(v.balance)}`).join("; "));
  const ata = getAssociatedTokenAddressSync(mint, daniel.publicKey);
  log("Daniel wallet dUSDT", undefined, usd(BigInt((await connection.getTokenAccountBalance(ata)).value.amount)));

  const out = path.resolve(__dirname, "../.localnet/demo-run.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ rpc: RPC, daniel: daniel.publicKey.toBase58(), maya: maya.publicKey.toBase58(), grandma: grandma.publicKey.toBase58(), run }, null, 2));
  console.log(`\nwrote ${out}`);
  await venue.unsubscribe();
  process.exit(0);
}

main().catch((e) => {
  console.error("DEMO FAILED:", e);
  if (e.logs) console.error(e.logs.join("\n"));
  process.exit(1);
});
