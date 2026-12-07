/**
 * MORROW localnet: Velocity's real program binary (dumped from devnet) + MORROW, in LiteSVM,
 * served over JSON-RPC on :8899 / WS :8900. Devnet accounts (markets, state, mints) are cloned
 * lazily; Pyth Lazer oracles are replaced by prices we control; a house maker quotes SOL-PERP.
 *
 *   npm run localnet                      # start
 *   npm run set-price -- SOL-PERP 72.5    # move the oracle
 *   npm run fund -- <pubkey> [sol] [usd]  # SOL + dUSDT for a wallet
 *   npm run warp -- <seconds>             # jump the clock (time-locked vaults)
 *
 * Env: DEVNET_RPC_URL (clone source), LOCALNET_PORT (8899), MORROW_SO (path to morrow.so),
 *      START_PX (initial SOL price; default = devnet oracle's last value).
 */
import fs from "node:fs";
import path from "node:path";
import { PublicKey } from "@solana/web3.js";
import { ACCOUNT_SIZE, AccountLayout, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import * as sdk from "@velocity-exchange/sdk";
import { dumpUpgradeableProgram, LocalChain } from "./chain";
import { HouseMaker } from "./maker";
import { startRpc } from "./rpc";
import idl from "../../src/lib/morrow/idl.json";

const DEVNET = process.env.DEVNET_RPC_URL || "https://api.devnet.solana.com";
const PORT = Number(process.env.LOCALNET_PORT || 8899);
const CACHE = path.resolve(__dirname, "../../.localnet");
const cfg = sdk.configs.devnet;
const VELOCITY = new PublicKey(cfg.VELOCITY_PROGRAM_ID);
const MORROW = new PublicKey(process.env.NEXT_PUBLIC_MORROW_PROGRAM_ID || (idl as { address: string }).address);
const QUOTE_MINT = new PublicKey(cfg.QUOTE_MINT_ADDRESS);
const LAMPORTS = 1_000_000_000n;

async function loadProgram(chain: LocalChain, name: string, id: PublicKey, explicit?: string) {
  const cached = path.join(CACHE, `${name}.so`);
  const file = explicit && fs.existsSync(explicit) ? explicit : fs.existsSync(cached) ? cached : null;
  let elf: Buffer | null = file ? fs.readFileSync(file) : null;
  if (!elf) {
    console.log(`[localnet] ${name}.so not found locally; dumping ${id.toBase58()} from devnet...`);
    elf = await dumpUpgradeableProgram(chain.remote, id);
    if (!elf) throw new Error(`${name}: no ${cached} and ${id.toBase58()} is not deployed on devnet. Set MORROW_SO=/path/to/morrow.so (CI artifact "morrow-so").`);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(cached, elf);
  }
  chain.addProgram(id, elf);
  console.log(`[localnet] loaded ${name} ${id.toBase58()} (${elf.length} bytes${file ? ` from ${path.relative(process.cwd(), file)}` : ", dumped from devnet"})`);
}

async function main() {
  const chain = new LocalChain(DEVNET);
  await chain.syncClockToRemote();
  await loadProgram(chain, "velocity", VELOCITY);
  await loadProgram(chain, "morrow", MORROW, process.env.MORROW_SO);
  await chain.ensure([QUOTE_MINT, new PublicKey(cfg.VELOCITY_PROGRAM_ID)]);

  // Controlled oracles: every Lazer oracle of the configured markets.
  const markets = new Map<string, PublicKey>();
  for (const m of [...cfg.PERP_MARKETS, ...cfg.SPOT_MARKETS]) {
    try {
      const isStable = m.oracleSource === sdk.OracleSource.PYTH_LAZER_STABLE_COIN;
      const start = m.symbol === "SOL-PERP" && process.env.START_PX ? Number(process.env.START_PX) : isStable ? 1 : undefined;
      await chain.controlOracle(m.oracle, start);
      markets.set(m.symbol, m.oracle);
    } catch (e) {
      console.warn(`[localnet] ${m.symbol}: oracle not controlled (${(e as Error).message})`);
    }
  }
  const solOracle = markets.get("SOL-PERP")!;
  console.log(`[localnet] SOL-PERP oracle at $${chain.oraclePrices.get(solOracle.toBase58())!.toFixed(4)}`);

  const fund = async (owner: PublicKey, quote: bigint, sol = 10n * LAMPORTS) => {
    if (sol > 0n) chain.airdrop(owner, sol);
    const ata = getAssociatedTokenAddressSync(QUOTE_MINT, owner, true);
    const cur = chain.getAccount(ata);
    const prev = cur ? AccountLayout.decode(cur.data).amount : 0n;
    const data = Buffer.alloc(ACCOUNT_SIZE);
    AccountLayout.encode(
      { mint: QUOTE_MINT, owner, amount: prev + quote, delegateOption: 0, delegate: PublicKey.default, state: 1, isNativeOption: 0, isNative: 0n, delegatedAmount: 0n, closeAuthorityOption: 0, closeAuthority: PublicKey.default },
      data,
    );
    chain.setAccount(ata, { lamports: chain.rentExempt(ACCOUNT_SIZE), data, owner: TOKEN_PROGRAM_ID });
    return ata;
  };

  const maker = new HouseMaker({
    rpcUrl: `http://127.0.0.1:${PORT}`,
    marketIndex: 0,
    halfSpreadBps: 5,
    size: 1000n * LAMPORTS, // 1,000 SOL per side
    deposit: 2_000_000n * 1_000_000n,
    oraclePrice: () => chain.oraclePrices.get(solOracle.toBase58())!,
    fund: (o, q) => fund(o, q),
  });

  startRpc(chain, PORT, {
    localnet_info: () => ({
      cluster: "localnet",
      forkOf: "devnet",
      velocityProgram: VELOCITY.toBase58(),
      morrowProgram: MORROW.toBase58(),
      quoteMint: QUOTE_MINT.toBase58(),
      maker: maker.authority.toBase58(),
      makerQuote: maker.lastQuote,
      prices: Object.fromEntries([...markets].map(([s, o]) => [s, chain.oraclePrices.get(o.toBase58())])),
      slot: chain.slot(),
      unixTimestamp: chain.unix(),
      clonedAccounts: chain.cloneCount,
      transactions: chain.txs.size,
    }),
    localnet_setPrice: async ([symbol, price]) => {
      const o = markets.get(String(symbol));
      if (!o) throw new Error(`unknown market ${symbol}; known: ${[...markets.keys()].join(", ")}`);
      const p = Number(price);
      if (!(p > 0)) throw new Error("price must be > 0");
      chain.setOraclePrice(o, p);
      console.log(`[localnet] ${symbol} -> $${p}`);
      if (symbol === "SOL-PERP") await maker.requote();
      return { symbol, price: p };
    },
    localnet_fund: async ([owner, sol, quote]) => {
      const pk = new PublicKey(String(owner));
      const ata = await fund(pk, BigInt(Math.round(Number(quote ?? 10_000) * 1e6)), BigInt(Math.round(Number(sol ?? 10) * 1e9)));
      return { owner: pk.toBase58(), ata: ata.toBase58() };
    },
    localnet_warp: ([seconds]) => {
      chain.warp(Number(seconds));
      return { unixTimestamp: chain.unix(), slot: chain.slot() };
    },
  });
  console.log(`[localnet] RPC http://127.0.0.1:${PORT}  WS ws://127.0.0.1:${PORT + 1}`);

  await maker.start();
  console.log(`[localnet] house maker ${maker.authority.toBase58()} quoting SOL-PERP ${JSON.stringify(maker.lastQuote)}`);
  setInterval(() => maker.requote(), 3000);
  console.log("[localnet] ready");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
