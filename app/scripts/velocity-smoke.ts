/**
 * Read-only devnet smoke test. Checks the things the README claims about devnet:
 *  - the MORROW program is deployed and executable at NEXT_PUBLIC_MORROW_PROGRAM_ID (or the IDL address);
 *  - VelocityVenue loads Velocity's devnet markets through the SDK;
 *  - how fresh the SOL-PERP oracle is (on devnet it is a Pyth Lazer account that needs an
 *    off-chain pusher; when nobody pushes it goes stale and Velocity rejects fills).
 * Uses a throwaway in-memory keypair; sends no transactions and needs no funds.
 *
 *   npm run smoke
 */
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import * as sdk from "@velocity-exchange/sdk";
import { VelocityVenue } from "../src/lib/perps/velocity";
import { KeypairWallet } from "../src/lib/wallet";
import idl from "../src/lib/morrow/idl.json";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
const MORROW = new PublicKey(process.env.NEXT_PUBLIC_MORROW_PROGRAM_ID || idl.address);
const LAZER_DISC = Buffer.from([159, 7, 161, 249, 34, 81, 121, 133]);

async function main() {
  const conn = new Connection(RPC, "confirmed");
  let failures = 0;
  const check = (ok: boolean, msg: string) => {
    console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`);
    if (!ok) failures++;
  };

  const prog = await conn.getAccountInfo(MORROW);
  check(!!prog?.executable, `MORROW program ${MORROW.toBase58()} ${prog?.executable ? "is deployed and executable" : "is not deployed"}`);

  const venue = new VelocityVenue({ env: "devnet", pollMs: 60_000 });
  await venue.init(new KeypairWallet(Keypair.generate()), conn);
  const markets = venue.markets();
  check(markets.length > 0, `Velocity devnet: ${markets.length} perp markets (${markets.map((m) => m.symbol).join(", ")})`);
  check(venue.quoteMint().equals(new PublicKey(sdk.configs.devnet.QUOTE_MINT_ADDRESS)), `quote mint ${venue.quoteMint().toBase58()}`);

  const sol = sdk.configs.devnet.PERP_MARKETS.find((m) => m.symbol === "SOL-PERP")!;
  const oracle = await conn.getAccountInfo(sol.oracle);
  if (oracle && oracle.data.subarray(0, 8).equals(LAZER_DISC)) {
    const price = Number(oracle.data.readBigInt64LE(8)) * 10 ** oracle.data.readInt32LE(32);
    const publishedMs = Number(oracle.data.readBigUInt64LE(16) / 1000n);
    const ageMin = (Date.now() - publishedMs) / 60_000;
    console.log(`INFO  SOL-PERP oracle ${sol.oracle.toBase58()}: $${price.toFixed(4)}, published ${new Date(publishedMs).toISOString()} (${ageMin.toFixed(1)} min ago)`);
    console.log(`INFO  ${ageMin < 2 ? "oracle is live: devnet trading may work" : "oracle is stale: Velocity devnet fills fail; use the localnet (npm run localnet)"}`);
  } else console.log(`INFO  SOL-PERP oracle ${sol.oracle.toBase58()} is not a Pyth Lazer account`);

  await venue.unsubscribe();
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error("SMOKE FAILED:", e);
  process.exit(1);
});
