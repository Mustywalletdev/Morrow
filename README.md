<p align="center">
  <img src="docs/assets/banner.png" alt="MORROW: turn winning trades into tomorrow" width="100%">
</p>

<h1 align="center">MORROW</h1>

<p align="center">
  <strong>Save part of every winning trade for the people you love.</strong><br>
  Built on Solana for the Solana Perps and Prediction Markets Hackathon.
</p>

<p align="center">
  <a href="https://morrow.morrow-app.workers.dev"><b>Live app (devnet)</b></a> ·
  <a href="https://explorer.solana.com/address/3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv?cluster=devnet">Program on Explorer</a> ·
  <a href="video/pitch/">Pitch video</a> ·
  <a href="video/technical/">Technical walkthrough</a> ·
  <a href="SUBMISSION.md">Submission</a>
</p>

---

## The problem

Perpetual-futures traders win and lose in cycles. A good week is usually followed by bigger positions, and the profit
goes back into the market. Very few traders move money out while they are ahead, because doing it by hand takes
several steps at exactly the moment they would rather be trading.

## What MORROW does

MORROW sits beside a trading account on [Velocity](https://velocity.exchange), a perpetuals exchange on Solana.
When you close a trade at a profit, MORROW asks whether to put part of it aside:

> **Save $220.81?** Send $88.32 to Maya's Future · Send $88.32 to First home · Send $44.16 to Rainy day

One confirmation sends a single Solana transaction. It settles the profit on Velocity, withdraws the share you chose and
splits it across your **purpose vaults**. Either every step happens or none does.

<p align="center">
  <img src="docs/assets/screen-trade.png" alt="The MORROW trade page: live SOL-PERP chart, order ticket, collateral and realized PnL" width="100%">
</p>

---

## How it works

1. **Activate.** MORROW reads your realized PnL from your Velocity account and stores it as your *high-water mark*.
   Profit made before you joined never counts.
2. **Create vaults.** Name each one after what it is for, such as a child's fund, a home deposit or a rainy-day pot,
   and pick its withdrawal rule.
3. **Choose your splits,** for example 10% / 10% / 5%. The rest of each profit stays in your trading account.
4. **Trade on Velocity.** When realized PnL rises above the high-water mark, MORROW offers the new profit, one line per
   vault.
5. **Confirm once.** The save runs in one transaction and raises the high-water mark to the PnL it used, so the same
   dollar is never counted twice.

<p align="center">
  <img src="docs/assets/hwm.png" alt="Chart: cumulative realized PnL, the high-water mark, and the amount saved at each new high" width="100%">
</p>

After a loss, nothing is offered until your realized PnL is back above the mark, and then only the part above it.
The chart is an illustrative PnL path; the saved amounts come from MORROW's real allocation code
(`app/src/lib/allocation/math.ts`), which the program checks against the same fixtures.

### Vault rules

| Type | Who can withdraw | When |
|---|---|---|
| Flexible | Owner | Any time |
| Time-locked | Owner | After the unlock date |
| Beneficiary | The named beneficiary only, never the owner | After the unlock date |

Anyone can deposit into any vault, so a grandparent can add to a child's fund. Money leaves a vault only through the
program's `withdraw` instruction, under the vault's rule.

<p align="center">
  <img src="docs/assets/screen-purposes.png" alt="Purpose vaults on the landing page, each with its own colour" width="100%">
</p>

---

## Architecture

<p align="center">
  <img src="docs/assets/architecture.png" alt="Architecture: browser app, Cloudflare Worker and Solana devnet programs" width="100%">
</p>

MORROW has three parts. None of them holds user funds or keys.

**1. The MORROW program** (`program/`, Anchor 0.31, Rust). Six instructions:

| Instruction | What it does |
|---|---|
| `init_user` | Creates the `UserConfig` PDA and sets the high-water mark to the owner's current Velocity `settled_perp_pnl` |
| `create_vault` | Creates a `Vault` PDA and its program-owned token account, with a fixed withdrawal rule |
| `set_splits` | Stores up to eight (vault, basis points) pairs, at most 100% in total |
| `allocate` | Reads realized PnL from the owner's Velocity account, computes each vault's share of the profit above the mark, moves the tokens and raises the mark |
| `deposit` | Anyone adds tokens to a vault |
| `withdraw` | Moves tokens out, only if the vault's rule allows the signer at the current time |

Accounts:

| Account | Seeds | Holds |
|---|---|---|
| `UserConfig` | `["user", owner]` | owner, savings mint, high-water mark, total saved, vault count, splits |
| `Vault` | `["vault", owner, vault_id]` | name, purpose, rule, beneficiary, unlock time, running totals |
| Vault token account | `["vault_token", vault]` | the vault's dUSDT, owned by the program |

`allocate` does not trust the client for the PnL figure. It reads the owner's Velocity `User` account and checks the
owning program, the address derivation, the size, the discriminator and the authority before it uses
`settled_perp_pnl`. It can move at most the amount withdrawn from Velocity in the same transaction.

**2. The web app** (`app/`, Next.js static export). Pages hold no logic: everything lives in hooks
(`useMorrow`, `usePerps`, `useLive`). Velocity is reached only through a `PerpsVenue` interface
(`app/src/lib/perps/`), so another venue can be added without touching the rest of the app.
The one-tap transaction is built in `app/src/lib/allocation/buildAllocationTx.ts`:

```
[ compute budget,
  (devnet) ed25519 verify + post a signed Pyth Pro price,
  Velocity: update AMM + settle PnL + withdraw,
  MORROW:   allocate  -> vault 1, vault 2, vault 3 ]
```

It is checked against Solana's 1,232-byte limit before it is signed.

**3. The edge Worker** (`app/worker/`, Cloudflare). It serves the static site and a small API:

| Route | What it does |
|---|---|
| `GET /api/health` | Which live sources are configured (`pyth`, `rpc: helius \| public`) |
| `GET /api/markets` | Prices and 24h stats for SOL, BTC, ETH, HYPE, ZEC (Coinbase public API, cached 5 s) |
| `GET /api/candles?symbol=SOL&tf=900` | Candles for the charts |
| `GET /api/pyth/update?feeds=6,1,2,8` | A signed Pyth Pro (Lazer) update in Solana format, for Velocity's `postPythLazerOracleUpdate` |
| `POST /api/rpc` and WebSocket | Devnet JSON-RPC relay to Helius, limited to the methods the app uses |

API keys (`PYTH_API_KEY`, `HELIUS_API_KEY`) are Worker secrets and never reach the browser.

### Why devnet trading needed extra work

Velocity's devnet markets read Pyth Lazer price accounts, and Velocity's own devnet price pusher was not running
during the hackathon. MORROW does not wait for it: every devnet order starts with Velocity's permissionless
`postPythLazerOracleUpdate`, carrying a fresh Pyth-signed price fetched by the Worker. The order transaction is
`[compute budget, ed25519 verify, post Pyth update, Velocity place-and-take]`, about 980 bytes.

---

## What is live and what is simulated

| Part | Where it runs | State |
|---|---|---|
| MORROW program | Solana devnet, [`3UHkaf…VGv`](https://explorer.solana.com/address/3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv?cluster=devnet) | Deployed, 335,712 bytes ([deploy transaction](https://explorer.solana.com/tx/5m9GGW1t4okspdv67jLi669o4s3nmnqq6ovqJmmbY9vPBeM34vdjGGc2LrPNrjUj8Thy6exUqw4w7yebdcDp8LhC?cluster=devnet)) |
| Activate, vaults, splits, deposits, withdrawals | Devnet, from the live site | Working; a run with every signature is in [`docs/DEVNET_RUN.md`](docs/DEVNET_RUN.md) |
| Trading (open, close) | Velocity devnet, with Pyth Pro prices posted per order | Working. Fills come from Velocity's thin devnet market and sit well away from the reference price, so a round trip loses money |
| Profit and the one-tap save | Local fork: Velocity's real program, copied byte for byte from devnet | Working, in the browser and as a script. The price feed and the market maker are simulated |
| Prices and charts | Coinbase public API via the Worker | Live |
| Usage stats and activity | Read from the MORROW program's accounts and transactions | Live |

**Why a local fork for the profit step.** A save needs a realized profit, and Velocity's devnet market cannot produce
one on demand: its quotes sit far from the oracle price, so every devnet round trip loses money. The local fork runs
Velocity's real program next to MORROW's in an in-process Solana VM, clones the market accounts from devnet, and lets
us set the price. Only two things are simulated: the price feed and a small market maker that quotes around it.

**No wallet needed.** On devnet, **Use a test wallet** creates a key in the browser (localStorage, devnet only).
Browser wallets such as Phantom, Solflare and Backpack work as usual.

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
  src/components/app/           app shell (top navigation, wallet) and app views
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
  scripts/devnet-trade.ts       open and close 0.1 SOL-PERP on devnet with fresh Pyth prices
  scripts/docs-figures.ts       renders the README figures in docs/assets
  worker/                       Cloudflare Worker: static site + /api routes
  scripts/build-edge-worker.mjs Cloudflare deploy with the files embedded in the Worker
  wrangler.jsonc                Cloudflare Workers static-assets config

docs/VELOCITY_SDK_NOTES.md      how MORROW integrates with Velocity (APIs, account layout, findings)
docs/DEVNET_RUN.md              devnet run with every transaction signature
docs/assets/                    README figures and screenshots
video/                          pitch and technical videos, scripts and reports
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
| Motion | CSS keyframes | Hero entrance, dawn gradient and vault pillars, all off under `prefers-reduced-motion` |
| Charts | lightweight-charts (TradingView), Recharts | Candles on the trade page; vault history and the high-water-mark illustration |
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

The site is a static Next.js export served by the Cloudflare Worker in `app/worker/` (routes listed under Architecture).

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

- Velocity's devnet market fills far from the reference price, so a devnet round trip loses money. The profit-and-save
  path is shown on the local fork.
- The public devnet RPC is rate-limited. Under load, point `DEVNET_RPC_URL` at a dedicated devnet endpoint.
- Only Velocity sub-account 0 is read.
- Allocation is always confirmed by the user; nothing moves automatically.

## Roadmap

- Mainnet launch on Velocity once its markets and price feeds are live there, after an external audit.
- Optional automatic saving: a standing instruction that runs the same `allocate` after each profitable close.
- More venues behind the `PerpsVenue` interface, and prediction-market winnings as a second profit source.
- Yield on vault balances, recurring deposits, several beneficiaries per vault and guardian recovery.

## License and credits

Built by [Mustywalletdev](https://github.com/Mustywalletdev). Velocity SDK by Velocity; price data by Pyth and
Coinbase; RPC by Helius. Brand artwork in `app/public/brand/`.
