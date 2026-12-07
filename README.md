# MORROW

**Turn winning trades into savings for the people you love.**

**Live on Solana devnet:** https://morrow.morrow-app.workers.dev (test tokens only)

MORROW sits next to a perpetual-futures account on [Velocity](https://velocity.exchange) (Solana). When you close a
trade at a profit, MORROW asks whether to put part of that profit aside, then moves it in one transaction into
**purpose vaults**: a fund for your child, a deposit for a home, personal savings.

---

## How it works

1. **Connect and onboard.** MORROW records your current realized PnL on Velocity as a *high-water mark*. Profit you
   made before joining is never counted.
2. **Create vaults** and choose what share of each new profit goes to each one, for example 10% / 10% / 5%.
3. **Trade on Velocity.** When a position closes in profit, MORROW shows a prompt such as
   *"Send $103.35 to Maya's Future?"*, one line per vault.
4. **Confirm once.** A single transaction settles the profit on Velocity, withdraws the amount being saved and splits
   it across your vaults. Either every step happens or none does.
5. **Only new profit counts.** After a loss, no prompt appears until your realized PnL is back above the high-water
   mark, and then only the part above it is offered.

### Vault types

| Type | Who can withdraw | When |
|---|---|---|
| Flexible | Owner | Any time |
| Time-locked | Owner | After the unlock date |
| Beneficiary | The named beneficiary only (never the owner) | After the unlock date |

Anyone can deposit into any vault, so a grandparent can add to a child's fund. Funds leave a vault only through
`withdraw`, under the rules above.

---

## Status

| Component | State |
|---|---|
| Anchor program | Built in CI; 30 tests passing (spec tests 1–13 plus shared-fixture checks) |
| Devnet program | Deployed: [`3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv`](https://explorer.solana.com/address/3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv?cluster=devnet), 335,712 bytes, 1.3× upgrade headroom ([deploy transaction](https://explorer.solana.com/tx/5m9GGW1t4okspdv67jLi669o4s3nmnqq6ovqJmmbY9vPBeM34vdjGGc2LrPNrjUj8Thy6exUqw4w7yebdcDp8LhC?cluster=devnet)) |
| Devnet flows | Onboarding, vault creation, splits, deposits, an allowed withdrawal and a rejected one, run on devnet with `app/scripts/devnet-vaults.ts` (signatures in `docs/DEVNET_RUN.md`) |
| Website | Landing page and app on Cloudflare Workers, pointed at devnet |
| Devnet trading | Works on Velocity devnet: each order first posts a fresh Pyth Pro price on-chain. A browser test runs the whole app flow on devnet (dUSDT faucet, activate, vault, splits, deposit, open, close, vault deposit) |
| End-to-end trading demo | Passes on the local Velocity fork, both scripted and through the UI in a browser |

### About trading on devnet

Velocity's devnet markets read Pyth Lazer price accounts, and Velocity's own devnet price pusher is not always running
(the SOL-PERP feed had been stale for days when this was built). MORROW does not depend on it: on devnet, every order
transaction starts with Velocity's permissionless `postPythLazerOracleUpdate`, carrying a Pyth Pro (Lazer) update
signed by Pyth and fetched by the site's Worker (`/api/pyth/update`). The transaction is
`[compute budget, ed25519 verify, post Pyth update, Velocity order]`, about 980 bytes.

- Needs the `PYTH_API_KEY` Worker secret (see Deployment). Without it, the trade page shows that orders are paused.
- SOL, BTC and ETH are tradable (the markets Velocity lists on devnet). HYPE and ZEC, Velocity mainnet markets, are
  shown watch-only with live prices and charts.
- Fills come from Velocity's devnet market and can sit some way off the reference price.
- No wallet install needed: **Use a test wallet** creates a devnet key in the browser (localStorage, devnet only).
  Browser wallets (Phantom, Solflare, Backpack) work as usual.
- `DEPLOYER_KEYPAIR=… PYTH_API_KEY=… npx tsx scripts/devnet-trade.ts` opens and closes 0.1 SOL-PERP from a script.

The one-tap save needs a realized profit, which on devnet means a winning trade. The local fork below can set the
price, so it shows the full profit-and-save path on demand.

### The local fork

The local fork runs **Velocity's real program**, copied byte for byte from its devnet deployment, together with
MORROW's program, in an in-process Solana VM. Market accounts are cloned from devnet on first use. Two things are
simulated:

- **the price feed:** we set the oracle price;
- **the counterparty:** a small "house" market maker quotes around that price.

Everything else is the real code path, including the one-tap transaction executed by Velocity's own program.

---

## Repository layout

```
program/                        Anchor program (Rust) and its tests
  programs/morrow/src/
    lib.rs                      instruction entry points
    state.rs                    UserConfig, Vault, splits
    math.rs                     allocation maths
    velocity.rs                 reads realized PnL from the owner's Velocity account
    instructions/               init_user, create_vault, set_splits, allocate, deposit, withdraw
  tests/                        LiteSVM tests and shared fixtures (fixtures/allocation.json)

app/                            Next.js frontend and scripts
  src/app/                      routes: / (landing), /app, /app/trade, /app/vaults, /app/vault?address=, /app/settings
  src/components/marketing/     landing page sections
  src/components/app/           app shell (sidebar, wallet) and app views
  src/components/ui/            design-system primitives (Radix-based)
  src/hooks/                    all UI state and actions (pages hold no logic)
  src/lib/perps/                PerpsVenue interface and the Velocity implementation
  src/lib/morrow/               MORROW client: instructions, accounts, events
  src/lib/allocation/           allocation maths and the one-tap transaction builder
  scripts/localnet/             local Velocity fork: RPC server, oracle control, house maker
  scripts/demo-e2e.ts           the full demo, scripted
  scripts/devnet-vaults.ts      vault flows on public devnet (no trading)
  scripts/velocity-smoke.ts     read-only devnet health check
  scripts/deploy-program.ts     devnet deploy without the Solana CLI
  scripts/build-edge-worker.mjs Cloudflare deploy with the files embedded in the Worker
  wrangler.jsonc                Cloudflare Workers static-assets config

docs/VELOCITY_SDK_NOTES.md      how MORROW integrates with Velocity (APIs, account layout, findings)
.github/workflows/morrow-ci.yml program: build, test and devnet deploy
.github/workflows/web.yml       website: typecheck, tests, static build, Cloudflare deploy
```

### Frontend stack

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router, static export), React 19 | No server needed: the app reads and writes Solana directly |
| Styling | Tailwind CSS 4 with design tokens in `globals.css` | One set of tokens for the light landing page and the dark app |
| Primitives | Radix UI (dialog, tabs, accordion, dropdown, tooltip) with `class-variance-authority` | Accessible behaviour without a visual opinion |
| Icons | lucide-react | MIT-licensed, consistent stroke style, tree-shaken per icon |
| Motion | motion (Framer Motion) | Scroll reveals and the hero, with `prefers-reduced-motion` respected |
| Charts | Recharts | Vault balance history and the high-water-mark illustration |
| Globe | cobe | 5 kB WebGL globe on the landing page |
| Toasts | sonner | Transaction results |
| Type | Outfit (display), Inter (text), Geist Mono, all self-hosted via Fontsource | No third-party font requests, which keeps the CSP strict |
| Wallets | Solana wallet adapter (Wallet Standard) | Phantom, Solflare, Backpack and others without a hard-coded list |

---

## Getting started

**Requirements:** Node.js 22 and internet access to the Solana devnet RPC (the local fork clones accounts from it).
Building the program needs Solana 2.3.13 and Anchor 0.31.1; CI does this for you, and the built `morrow.so` is
published as the `morrow-so` workflow artifact.

```bash
cd app
npm install
```

### Run the website against devnet

```bash
npm run dev
```

Open http://localhost:3000 and connect a wallet set to devnet. The overview page walks you through getting devnet SOL
and test dUSDT, activating MORROW, creating a vault and choosing splits.

### 1. Start the local fork

Put `morrow.so` at `app/.localnet/morrow.so`, or point `MORROW_SO` at it. Once MORROW is deployed on devnet, the
server fetches it from devnet automatically.

```bash
npm run localnet
```

This serves JSON-RPC on `http://127.0.0.1:8899` (WebSocket on `:8900`).

### 2. Run the app

In a second terminal:

```bash
NEXT_PUBLIC_CLUSTER=localnet npm run dev
```

Open http://localhost:3000. On the local fork, the header offers three demo wallets: Daniel, Maya and Grandma. Fund a
wallet from the home page, onboard, create vaults, set splits, then trade on `/trade`. The trade page also has
controls to move the oracle price.

### 3. Or run the whole demo as a script

```bash
npm run demo:e2e
```

The script covers onboarding, vault creation and splits. It then plays out a profitable trade and the one-tap save,
Grandma's deposit, the rejected withdrawals, a loss and the recovery, and prints every transaction signature.

### Local fork controls

| Command | Effect |
|---|---|
| `npm run set-price -- SOL-PERP 70.5` | Set the oracle price |
| `npm run fund -- <wallet> 10 20000` | Give a wallet 10 SOL and 20,000 dUSDT |
| `npm run warp -- <seconds>` | Move the clock forward, e.g. past a vault's unlock date |
| `npm run localnet:info` | Show prices, the maker's quotes and the current slot and time |

---

## Testing

```bash
# Program tests (LiteSVM, in-process). Needs program/target/deploy/morrow.so.
cd program && npm install && npm test
```

```bash
# App unit tests: allocation maths against the same fixtures as the program, plus formatting
cd app && npm test
```

```bash
# Read-only devnet checks: MORROW deployed? Velocity markets load? Oracle age?
cd app && npm run smoke
```

CI (`.github/workflows/morrow-ci.yml`) builds the program and runs the Rust unit tests and the LiteSVM suite on every
push. It uploads the program binary and IDL as artifacts.

---

## Deployment (devnet only)

### Website (Cloudflare)

The site is a static Next.js export served by a Cloudflare Worker (`app/worker/`), which also answers a small API:

| Route | What it does |
|---|---|
| `GET /api/health` | Which live sources are configured (`pyth`, `rpc: helius \| public`) |
| `GET /api/markets` | Spot prices and 24h stats for SOL, BTC, ETH, HYPE, ZEC (Coinbase public API, cached 5 s) |
| `GET /api/candles?symbol=SOL&tf=900` | OHLC candles for the charts |
| `GET /api/pyth/update?feeds=6,1,2,8` | One signed Pyth Pro update in Solana format, for Velocity's `postPythLazerOracleUpdate` |
| `POST /api/rpc` (and WebSocket) | Devnet JSON-RPC relay to Helius, limited to the methods the app uses |

Worker secrets (Cloudflare dashboard → Workers & Pages → `morrow` → Settings → Variables and Secrets, type
**Secret**; or `npx wrangler secret put NAME`). They stay on the server and are never sent to the browser:

| Secret | Enables |
|---|---|
| `PYTH_API_KEY` | Devnet trading: a fresh Pyth price posted with each order |
| `HELIUS_API_KEY` | The `/api/rpc` relay. Without it, browsers use the public devnet RPC directly, which rate-limits and refuses server IPs |

- **CI (preferred):** `.github/workflows/web.yml` deploys with Workers static assets (`wrangler.jsonc`) on pushes to
  `main`, or on demand. It needs the `CLOUDFLARE_API_TOKEN` secret (an "Edit Cloudflare Workers" token) and the
  `CLOUDFLARE_ACCOUNT_ID` secret. Set the `DEVNET_RPC_URL` repository variable to use a dedicated devnet RPC; it is
  built into the public bundle, so use a key restricted to the site's domain.
- **By hand:** `cd app && npm run deploy` (static assets), or `npm run deploy:embedded`. The embedded variant
  bundles the files into the Worker script itself. It exists because wrangler's asset upload authenticates with a
  short-lived JWT, which some HTTPS proxies overwrite. Both serve the same headers (`public/_headers`: CSP, HSTS,
  frame denial), redirects and 404 page.
- **Preview locally:** `npm run preview` runs the production build under `wrangler dev` on http://localhost:8787.

### Program

Use the CI `deploy-devnet` job, which needs the `DEVNET_WALLET_KEYPAIR` and `MORROW_PROGRAM_KEYPAIR` repository
secrets, or run the script directly:

```bash
cd app
DEPLOYER_KEYPAIR=/path/to/wallet.json PROGRAM_KEYPAIR=/path/to/program-keypair.json \
PROGRAM_SO=/path/to/morrow.so npx tsx scripts/deploy-program.ts
```

The script:

- refuses any cluster other than devnet or localhost;
- reserves 1.3× the program size for upgrades;
- verifies the uploaded bytes before deploying;
- returns the upload buffer's rent if the deploy fails.

Keypair files stay outside the repository.

---

## Configuration

Copy `.env.example` to `app/.env.local`. Every value has a default.

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLUSTER` | `devnet` | `devnet` (the live site) or `localnet` (local fork) |
| `NEXT_PUBLIC_RPC_URL` | per cluster | RPC endpoint. On devnet, unset means `/api/rpc` when the Worker has a Helius key, else the public devnet RPC |
| `NEXT_PUBLIC_MORROW_PROGRAM_ID` | from the IDL | MORROW program address |
| `NEXT_PUBLIC_QUOTE_MINT` | Velocity's quote mint (dUSDT) | Savings mint override |
| `DEVNET_RPC_URL` | public devnet | Where the local fork clones accounts from |
| `MORROW_SO` | `app/.localnet/morrow.so` | Program binary for the local fork |
| `START_PX` | devnet's last SOL price | Starting oracle price on the local fork |

---

## Security model

- **Realized PnL is read on-chain**, from the owner's own Velocity account. MORROW checks the program owner, the
  address derivation, size, discriminator and authority, so a forged account is rejected.
- **No double counting.** Each allocation moves the high-water mark up to the PnL it used.
- **Bounded transfers.** `allocate` can move at most the amount withdrawn from Velocity in the same transaction.
- **Vault funds** sit in program-owned token accounts and leave only through `withdraw`, under the rules above.
- **Devnet only.** No mainnet deployment, keys or funds.

---

## Limitations

- Trading on public devnet is blocked while Velocity's devnet price feed is stale; the trade page shows how long it
  has been paused. Vaults, deposits, withdrawals and onboarding work on devnet.
- The public devnet RPC is rate-limited. Under load, point `DEVNET_RPC_URL` at a dedicated devnet endpoint.
- Only Velocity sub-account 0 is read.
- Allocation is always confirmed by the user; nothing moves automatically.

## Roadmap

Automatic allocation, more venues, guardian recovery, multiple beneficiaries, recurring deposits and yield on vault
balances.
