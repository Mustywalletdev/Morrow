/**
 * Devnet run of everything in the demo that does not need a fill (devnet's oracle is stale):
 * Velocity account, init_user (Mode A), three vaults, 10/10/5 splits, dUSDT from Velocity's faucet,
 * a third-party-style deposit, an allowed flexible withdrawal, a rejected beneficiary-vault withdrawal
 * by the owner, and the "no realized profit -> no prompt" check. Prints every signature.
 *
 *   DEPLOYER_KEYPAIR=/path/wallet.json npx tsx scripts/devnet-vaults.ts
 */
import fs from "node:fs";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import * as sdk from "@velocity-exchange/sdk";
import { VelocityVenue } from "../src/lib/perps/velocity";
import { MorrowClient, withdrawBlockReason } from "../src/lib/morrow/client";
import { previewAllocation } from "../src/lib/allocation/buildAllocationTx";
import { KeypairWallet } from "../src/lib/wallet";
import { buildTx, programErrorFromLogs, signSendConfirm, TxFailed } from "../src/lib/tx";
import idl from "../src/lib/morrow/idl.json";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
const YEAR = 365 * 24 * 3600;
const usd = (x: bigint) => `$${(Number(x) / 1e6).toFixed(2)}`;
const out: { step: string; signature?: string; note?: string }[] = [];
const log = (step: string, signature?: string, note?: string) => {
  out.push({ step, signature, note });
  console.log(`- ${step}${signature ? `\n    https://explorer.solana.com/tx/${signature}?cluster=devnet` : ""}${note ? `\n    ${note}` : ""}`);
};

async function main() {
  if (!RPC.includes("devnet")) throw new Error("devnet only");
  const conn = new Connection(RPC, "confirmed");
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.DEPLOYER_KEYPAIR!, "utf8"))));
  const daniel = new KeypairWallet(kp);
  const maya = Keypair.generate().publicKey; // beneficiary; never needs to sign here
  const morrow = new MorrowClient(conn, new PublicKey(process.env.NEXT_PUBLIC_MORROW_PROGRAM_ID || idl.address));
  const venue = new VelocityVenue({ env: "devnet", pollMs: 30_000 });
  await venue.init(daniel, conn);
  const mint = venue.quoteMint();
  const send = async (ixs: Parameters<typeof buildTx>[2], cu = 400_000) => signSendConfirm(conn, daniel, await buildTx(conn, daniel.publicKey, ixs, cu));
  console.log(`wallet ${daniel.publicKey.toBase58()}  balance ${(await conn.getBalance(daniel.publicKey)) / 1e9} SOL`);

  // dUSDT from Velocity's devnet faucet (permissionless mintToUser).
  const faucet = new sdk.TokenFaucet(conn, daniel as unknown as sdk.IWallet, new PublicKey("V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB"), mint);
  const [, createAta, mintTo] = await faucet.createAssociatedTokenAccountAndMintToInstructions(daniel.publicKey, new sdk.BN(1_000_000_000));
  log("faucet: 1,000 dUSDT to the wallet", await send([createAta, mintTo]));

  // Onboarding: Velocity account (if missing) + init_user in one transaction.
  let cfg = await morrow.fetchUserConfig(daniel.publicKey);
  if (!cfg) {
    const ixs = [...(await venue.ensureAccount()), await morrow.initUser(daniel.publicKey, mint, venue.pnlAccount())];
    log("onboard: create Velocity account + init_user (one transaction)", await send(ixs, 600_000));
    cfg = (await morrow.fetchUserConfig(daniel.publicKey))!;
  }
  await venue.refresh();
  log("UserConfig", undefined, `HWM ${usd(cfg.highWaterMark)} = Velocity settled_perp_pnl ${usd(await venue.getCumulativeRealizedPnl())} read on-chain from ${venue.pnlAccount().toBase58()}`);

  const now = Math.floor(Date.now() / 1000);
  const specs = [
    { name: "Maya's Future", purpose: "child", mode: "beneficiary", beneficiary: maya, unlockTs: now + 16 * YEAR },
    { name: "Property", purpose: "home", mode: "timeLocked", beneficiary: null, unlockTs: now + 5 * YEAR },
    { name: "Personal savings", purpose: "savings", mode: "flexible", beneficiary: null, unlockTs: 0 },
  ] as const;
  const base = cfg.vaultCount;
  for (const [i, v] of specs.entries()) log(`create_vault "${v.name}" (${v.mode})`, await send([await morrow.createVault(daniel.publicKey, mint, base + i, v)]));
  log("set_splits 10% / 10% / 5%", await send([await morrow.setSplits(daniel.publicKey, [{ vaultId: base, bps: 1000 }, { vaultId: base + 1, bps: 1000 }, { vaultId: base + 2, bps: 500 }])]));

  cfg = (await morrow.fetchUserConfig(daniel.publicKey))!;
  const p = (await previewAllocation(venue, cfg))!;
  log("allocation preview with no realized profit", undefined, `no prompt: ${p.blocked}`);

  const vaults = await morrow.fetchVaults(daniel.publicKey, cfg.vaultCount);
  const [mf, , ps] = vaults.slice(base, base + 3);
  log("deposit $50 into Maya's Future (anyone may deposit)", await send([await morrow.deposit(daniel.publicKey, mf, 50_000_000n)]));
  log("deposit $20 into Personal savings", await send([await morrow.deposit(daniel.publicKey, ps, 20_000_000n)]));
  const psNow = (await morrow.fetchVaultByAddress(ps.address))!;
  log("owner withdraws $5 from Personal savings (flexible: allowed)", await send([await morrow.withdraw(daniel.publicKey, psNow, 5_000_000n)]));

  const mfNow = (await morrow.fetchVaultByAddress(mf.address))!;
  try {
    await signSendConfirm(conn, daniel, await buildTx(conn, daniel.publicKey, [await morrow.withdraw(daniel.publicKey, mfNow, 1_000_000n)]), { skipPreflight: true });
    throw new Error("owner withdrew from a beneficiary vault: rule broken");
  } catch (e) {
    if (!(e instanceof TxFailed)) throw e;
    log("owner tries to withdraw from Maya's Future: rejected on-chain", e.signature, `${programErrorFromLogs(e.logs)}; UI: "${withdrawBlockReason(mfNow, daniel.publicKey, now)}"`);
  }

  for (const v of await morrow.fetchVaults(daniel.publicKey, cfg.vaultCount)) {
    if (v.vaultId < base) continue;
    const h = await morrow.fetchVaultHistory(v.address);
    log(`vault "${v.name}" ${v.address.toBase58()}`, undefined, `balance ${usd(v.balance)}; history: ${h.map((x) => `${x.kind} ${usd(x.amount)}`).join(", ")}`);
  }
  console.log(`balance after: ${(await conn.getBalance(daniel.publicKey)) / 1e9} SOL`);
  fs.mkdirSync(".localnet", { recursive: true });
  fs.writeFileSync(".localnet/devnet-run.json", JSON.stringify({ wallet: daniel.publicKey.toBase58(), out }, null, 2));
  await venue.unsubscribe();
  process.exit(0);
}

main().catch((e) => {
  console.error("DEVNET RUN FAILED:", e);
  if (e.logs) console.error(e.logs.join("\n"));
  process.exit(1);
});
