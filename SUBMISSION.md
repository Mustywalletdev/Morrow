# MORROW · Hackathon submission

> **Save part of every winning trade for the people you love, in one tap.**

| | |
|---|---|
| **Event** | Solana Perps and Prediction Markets Hackathon |
| **Live app (Solana devnet)** | https://morrow.morrow-app.workers.dev |
| **Code** | https://github.com/Mustywalletdev/Morrow |
| **Program (devnet)** | [`3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv`](https://explorer.solana.com/address/3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv?cluster=devnet) |
| **Pitch video (2:34)** | [`video/pitch/pitch.mp4`](video/pitch/pitch.mp4) · [script](video/pitch/script.md) |
| **Technical walkthrough (2:57)** | [`video/technical/technical.mp4`](video/technical/technical.mp4) · [script](video/technical/script.md) |
| **Devnet proof** | [`docs/DEVNET_RUN.md`](docs/DEVNET_RUN.md): every transaction signature from a full devnet run |
| **Builder** | [Mustywalletdev](https://github.com/Mustywalletdev) |

---

## In one sentence

MORROW is a savings layer for perpetual-futures traders on Solana. When a trade closes in profit, one tap settles the
profit on Velocity, withdraws the share you chose and splits it across purpose vaults, all in a single atomic
transaction. The rules are enforced by an on-chain program.

## Short description (280 characters)

MORROW turns trading wins into savings. Close a profitable perps trade on Velocity and one tap settles, withdraws and
splits part of the profit into on-chain vaults for your child, your home or a rainy day. It runs as one Solana
transaction, and you keep your keys.

---

## The problem

Perps traders are often good at making money and bad at keeping it.

- **Profit goes back into the market.** A good week usually ends with bigger positions. Gains that were never taken
  off the table are lost in the next drawdown.
- **Taking money out is tedious.** Settle the PnL, withdraw collateral, send it somewhere safe, split it between
  goals: several steps, and they come at the moment a trader would rather keep trading.
- **There is no commitment device.** Money moved to "savings" in the same wallet is one click from being traded again.
  Nothing protects a child's fund from a bad night.
- **Venues have no reason to help.** Their business is volume. None of them helps traders keep what they win.

Perps volume on Solana is at record levels, and much of it is retail. More people than ever are trading leveraged
products on-chain, and none of the venues gives them a habit of saving.

## The solution

MORROW adds the missing step: **saving becomes part of the trade itself.**

1. **Activate.** MORROW reads your realized PnL directly from your Velocity account and records it as your
   *high-water mark*. Profit made before you joined never counts.
2. **Create purpose vaults.** For example "Maya's Future", "First home" or "Rainy day". Each vault has its own
   withdrawal rule.
3. **Choose your splits.** For example 10% / 10% / 5% of every new profit. The rest stays in your trading account.
4. **Trade as normal.** When you close a position above your high-water mark, MORROW prompts:
   > **Save $220.81?** Send $88.32 to Maya's Future · $88.32 to First home · $44.16 to Rainy day
5. **Confirm once.** A single transaction settles the PnL on Velocity, withdraws exactly the saved amount, splits it
   into the vaults and raises the high-water mark. Either every step happens or none does.

After a losing trade, nothing is offered until you are back above your previous best, and then only the new profit.
The same dollar can never be saved twice.

### Vault rules, enforced on-chain

| Vault type | Who can withdraw | When |
|---|---|---|
| **Flexible** | The owner | Any time |
| **Time-locked** | The owner | Only after the unlock date |
| **Beneficiary** | Only the named beneficiary, never the owner | Only after the unlock date |

**Anyone can deposit into any vault.** A grandparent can add to a grandchild's fund from a shared link. Money leaves a
vault only through the program's `withdraw` instruction, under that vault's rule.

MORROW never holds keys and never moves money on its own. Every save is a transaction the trader signs.

---

## Demo videos

### Pitch (2:34)

The video covers the problem, the product, the moment of value, why it works on Solana, the team and the vision. All
of it is real product footage (99% of runtime); the only exception is a 1.4-second name card.

| Part | What it shows | Where it ran |
|---|---|---|
| Hook | Landing page with the brand artwork and the live price chart | Live site, devnet |
| Setup | Activating MORROW, creating "Maya's Future" (time-locked to 2042), saving 10% splits | Live site, devnet, confirmed transactions |
| The aha | Open a 400 SOL long, price rises 4%, close at +$883.24 realized, "Save $220.81?", one tap, vault balance grows | Local fork running Velocity's real program |
| Why it works | On-chain usage stats, recent activity, the Pyth live badge, the high-water-mark chart | Live site, devnet |

The voice-over and an on-screen label both state that the profitable trade runs on the local fork (see
[What is live and what is simulated](#what-is-live-and-what-is-simulated)).

### Technical walkthrough (2:57)

The video shows only code: the repository in a real editor and a real terminal, with no product UI. Every scene is
tied to exact file and line numbers in [`video/technical/script.md`](video/technical/script.md).

| Scene | Content |
|---|---|
| Repository | Where the Anchor program and the web app live |
| Main flow | Confirm hook, then the transaction builder, then Velocity's settle and withdraw, then `allocate` on-chain |
| Decision 1 | Never trust the client for the profit number: the program reads PnL from the Velocity account itself |
| Decision 2 | Compose, don't call: MORROW never calls into Velocity; the client composes both programs in one transaction |
| Decision 3 | High-water mark instead of per-trade bookkeeping: floor rounding, a proportional cap, the same maths in Rust and TypeScript |
| Hardest problem | Velocity's devnet oracles stopped updating; the fix posts a signed Pyth Pro price in the same transaction |
| Tests | `npm test` in the program (30 passing) and the app (14 passed), run live |
| What's next | The `PerpsVenue` interface that a second venue would implement |

Both videos use the ElevenLabs Eric voice with burned-in captions, mastered to −16 LUFS. QA reports with frame checks
and Whisper word-error rates (1.60% and 2.32%) are in [`video/pitch/report.md`](video/pitch/report.md) and
[`video/technical/report.md`](video/technical/report.md).

---

## What we built during the hackathon

Everything in this repository was written between 6 and 8 December 2026 (41 commits).

### On-chain program (Anchor 0.31, Rust)

- **Six instructions:** `init_user`, `create_vault`, `set_splits`, `allocate`, `deposit` and `withdraw`.
- **Deployed to Solana devnet** at `3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv` (335,712 bytes), with a deploy script
  that refuses any cluster other than devnet or localhost and verifies the uploaded bytes before deploying.
- **Trust-minimized PnL read.** `allocate` reads `settled_perp_pnl` from the owner's Velocity `User` account. Before
  using it, the program checks:
  - the owning program;
  - the PDA derivation;
  - the exact size (4,496 bytes) and the discriminator;
  - the authority and the sub-account.

  If Velocity changes its layout, the check fails closed.
- **Bounded transfers.** `allocate` takes a `max_total` equal to the amount withdrawn from Velocity in the same
  transaction, and never moves more.
- **High-water-mark accounting** with floor rounding and proportional scaling when the cap applies. A loss is never
  saved, and the same profit can't be saved twice.
- **Program-owned vault token accounts.** Funds leave only through `withdraw`, under the vault's rule.

### Tests

- **30 LiteSVM tests** run the compiled program in-process. They cover the spec's 13 scenarios:
  - onboarding, vault creation and splits;
  - a win, double allocation, loss and recovery, a partial close, the cap and rounding;
  - deposits, the three withdrawal rules, forged or misordered accounts, and vault isolation;
  - shared allocation fixtures.
- **14 app tests** (Vitest) run the TypeScript allocation maths against the **same fixture file** as the program, so
  the preview a user sees always matches what the chain will do.
- **6 Rust unit tests** (`cargo test --lib`), mostly for the allocation maths.

### The one-tap transaction

One atomic transaction, built in `app/src/lib/allocation/buildAllocationTx.ts`:

```
[ compute budget,
  (devnet) ed25519 verify + post a signed Pyth Pro price,
  Velocity: update AMM + settle PnL + withdraw,
  MORROW:   allocate(max_total = amount withdrawn)  ->  vault 1, vault 2, vault 3 ]
```

It is size-checked against Solana's 1,232-byte limit. If the oracle update would push it over, it is rebuilt without
the update.

### Devnet trading despite a stalled price feed

Velocity's devnet price pusher was not running during the hackathon (its SOL-PERP oracle was days old), so every
devnet order and withdrawal failed its margin check. MORROW fixes this without waiting:

- The Worker fetches a signed **Pyth Pro (Lazer)** update.
- The client prepends Velocity's own permissionless `postPythLazerOracleUpdate`, with its ed25519 verification, to
  each order.

Devnet trading on the live site works because of this.

### Local fork of Velocity

- An in-process Solana VM runs **Velocity's real program bytes, copied from devnet**, next to MORROW's.
- It clones the market accounts from devnet, with a controllable oracle and a small market maker.
- It serves standard JSON-RPC and WebSocket, so the unchanged web app runs against it.
- Controls: `set-price`, `fund`, `warp` (move the clock past an unlock date) and `localnet:info`.
- `npm run demo:e2e` runs the whole story as a script and prints every signature:
  - onboarding;
  - a profitable trade and the one-tap save;
  - a grandparent's deposit and the rejected withdrawals;
  - a loss and the recovery.

### Web app (Next.js 16 static export, React 19, Tailwind 4)

- **Landing page** with the brand artwork, purpose pillars, a live price chart and a globe.
- **App pages:**
  - an overview with guided onboarding;
  - a **trade page** with live candles for five markets (SOL, BTC, ETH, HYPE, ZEC), an order ticket, collateral and
    realized PnL;
  - vault creation and vault detail pages with history;
  - split settings.
- **Live protocol statistics** read from the MORROW program's accounts and recent transactions.
- **One-click devnet test wallet** (no extension needed). Phantom, Solflare and Backpack work through Wallet Standard.
- **Clean architecture:**
  - pages hold no logic; all state and actions live in hooks;
  - Velocity is reached only through a `PerpsVenue` interface, so a second venue can be added without touching the
    rest of the app.
- Accessible Radix primitives, self-hosted fonts, a strict CSP, and motion disabled under `prefers-reduced-motion`.

### Edge Worker (Cloudflare)

- Serves the static site and a small API:
  - `/api/markets` and `/api/candles` (Coinbase public data, cached);
  - `/api/pyth/update` (signed Pyth Pro updates in Solana format);
  - `/api/rpc` (a Helius devnet RPC relay, limited to the methods the app uses).
- **API keys stay server-side** as Worker secrets and never reach the browser.

### CI, scripts and docs

- **GitHub Actions:**
  - the program is built, unit-tested, LiteSVM-tested and deployed to devnet;
  - the website is type-checked, tested, built and deployed to Cloudflare.
- **Scripts:**
  - a devnet vault run (`devnet-vaults.ts`);
  - a devnet trade with fresh Pyth prices (`devnet-trade.ts`);
  - a read-only smoke check (`npm run smoke`).
- **Docs:**
  - a detailed README with architecture and figures;
  - Velocity integration notes (`docs/VELOCITY_SDK_NOTES.md`);
  - a devnet run log with every signature;
  - both videos with their scripts, briefs and QA reports.

---

## How it works (technical summary)

### Accounts

| Account | Seeds | Holds |
|---|---|---|
| `UserConfig` | `["user", owner]` | owner, savings mint, high-water mark, total saved, vault count, up to 8 splits |
| `Vault` | `["vault", owner, vault_id]` | name, purpose, withdrawal rule, beneficiary, unlock time, running totals |
| Vault token account | `["vault_token", vault]` | the vault's dUSDT, owned by the program |

### Instructions

| Instruction | What it does |
|---|---|
| `init_user` | Creates `UserConfig` and sets the high-water mark to the owner's current Velocity realized PnL |
| `create_vault` | Creates a `Vault` and its program-owned token account with a fixed withdrawal rule |
| `set_splits` | Stores up to eight (vault, basis points) pairs, at most 100% in total |
| `allocate` | Reads realized PnL from Velocity, computes each vault's share of the profit above the mark, transfers it and raises the mark |
| `deposit` | Anyone adds tokens to any vault |
| `withdraw` | Moves tokens out only if the vault's rule allows this signer at this time |

### The allocation maths

```
eligible   = max(0, realized_pnl − high_water_mark)
amount_i   = floor(eligible × bps_i / 10,000)
if Σ amount_i > max_total:   amount_i = floor(amount_i × max_total / Σ amount_i)
high_water_mark ← realized_pnl
```

Example: with a +$1,000 realized gain and splits of 10% / 10% / 5%, the vaults receive $100 / $100 / $50 and the mark
moves up by $1,000. Repeat the call and it fails with `NothingToAllocate`.

### Architecture

```
 Browser (Next.js static app)                Cloudflare Worker                 Solana devnet
 ┌──────────────────────────────┐            ┌────────────────────┐            ┌──────────────────────┐
 │ hooks: useMorrow, usePerps   │──/api/*───▶│ markets, candles   │            │ MORROW program       │
 │ PerpsVenue → Velocity SDK    │            │ Pyth Pro updates   │            │  UserConfig, Vaults  │
 │ buildAllocationTx            │──/api/rpc─▶│ Helius RPC relay   │──────────▶ │ Velocity program     │
 │ wallet signs every tx        │────────────────── transactions ───────────▶ │ Pyth Lazer oracle    │
 └──────────────────────────────┘            └────────────────────┘            └──────────────────────┘
```

A full diagram is in the [README](README.md#architecture).

---

## Why Solana

Saving from a trade only works if it costs almost nothing and happens in the same moment as the trade.

- **Atomic composition.** On Solana, Velocity's settle and withdraw and MORROW's three-way split fit in **one
  transaction**. It confirms in about a second for a fraction of a cent, so saving $5 from a small win makes as much
  sense as saving $500 from a big one. Two separate transactions would leave a gap where funds have left the exchange
  but are not yet saved.
- **Readable state.** Velocity's accounts are public, so MORROW's program can read a trader's realized profit
  **directly from chain state** instead of trusting an app or an off-chain report.
- **Programs can own funds.** A program-owned token account with rules in code is what makes a beneficiary vault
  trustworthy without a custodian. The owner cannot quietly take back a child's fund.
- **Signed prices in the same transaction.** Pyth's signed prices can be verified and posted in the same transaction
  that uses them, which kept devnet trading working when the exchange's own price feed stopped.

---

## What is live and what is simulated

| Part | Where it runs | State |
|---|---|---|
| MORROW program | Solana devnet | Deployed and executable ([deploy transaction](https://explorer.solana.com/tx/5m9GGW1t4okspdv67jLi669o4s3nmnqq6ovqJmmbY9vPBeM34vdjGGc2LrPNrjUj8Thy6exUqw4w7yebdcDp8LhC?cluster=devnet)) |
| Activate, vaults, splits, deposits, withdrawals | Devnet, from the live site | Working; every signature is in [`docs/DEVNET_RUN.md`](docs/DEVNET_RUN.md), including an on-chain rejection of an owner trying to withdraw from a beneficiary vault |
| Trading (open and close) | Velocity devnet, with a Pyth Pro price posted per order | Working. Fills come from Velocity's thin devnet market and sit far from the reference price, so a devnet round trip loses money |
| Profitable close and the one-tap save | Local fork running **Velocity's real program**, copied from devnet | Working in the browser and as a script. Only the price feed and a small market maker are simulated |
| Prices and charts | Coinbase public API through the Worker | Live |
| Usage stats and activity | Read from the MORROW program on devnet | Live |

**Why a local fork for the profit step.** A save needs a realized profit, and Velocity's devnet market cannot produce
one on demand. We tested it on 8 December: a long filled at $65.84 against a $59.78 oracle price, so every round trip
loses money. The fork runs the same Velocity program bytes and lets us set the price. We say this in the pitch video,
in the app and in the README.

**Not claimed:** mainnet deployment, a devnet profit, automatic saving, or any roadmap item as built.

---

## Try it

### On the live site (about 2 minutes, no wallet extension needed)

1. Open https://morrow.morrow-app.workers.dev and go to the app.
2. Click **Use a test wallet** (a devnet-only key kept in your browser), or connect Phantom, Solflare or Backpack on
   devnet.
3. Follow the overview: get devnet SOL and test dUSDT, **activate MORROW**, **create a vault** and **set splits**.
4. Deposit into a vault, try a withdrawal under each rule, and open `/app/trade` to place a devnet order with a posted
   Pyth price.

An example vault from the devnet run:
https://morrow.morrow-app.workers.dev/app/vault?address=CcQhQxKeoFs7rdrtnYK9sbnpKtKQuEKkN23ooPp4TJqD

### The full profit-and-save story, locally

```bash
cd app && npm install
npm run localnet                               # Velocity's real program + MORROW on a local fork
NEXT_PUBLIC_CLUSTER=localnet npm run dev       # in a second terminal; demo wallets Daniel, Maya and Grandma
npm run demo:e2e                               # or run the whole story as a script
```

### Tests

```bash
cd program && npm install && npm test    # 30 passing (LiteSVM)
cd app && npm test                       # 14 passed (Vitest)
```

---

## Challenges we ran into

- **A stalled devnet oracle.** Velocity's devnet price feed stopped updating, so every order and withdrawal failed its
  margin check. We traced it to stale Pyth Lazer accounts and used Velocity's permissionless
  `postPythLazerOracleUpdate` to post a fresh, Pyth-signed price at the front of our own transactions.
- **Transaction size.** Budget, ed25519 verification, the oracle post, Velocity's three steps and a three-vault
  allocate all have to fit in 1,232 bytes. The builder measures the serialized transaction and falls back gracefully.
- **No profit on devnet.** Devnet fills are far from the oracle price. Rather than fake a result, we built a local fork
  that runs Velocity's real program with a controllable price, and we label it clearly everywhere.
- **Trusting nothing from the client.** Reading another protocol's account safely means validating it fully: owner,
  PDA, size, discriminator, authority and sub-account. Otherwise anyone could pass a forged "profit".
- **Keeping the preview honest.** The TypeScript and Rust maths are tested against one shared fixture file, so the
  "Save $X?" prompt always equals what the chain moves.

## What's next

- **Automatic saving:** an opt-in standing instruction that runs the same `allocate` after each profitable close.
- **More venues** behind the `PerpsVenue` interface, and **prediction-market winnings** as a second profit source.
- **Mainnet** on Velocity once its markets and price feeds are live there, after an external audit.
- Yield on vault balances, recurring deposits, several beneficiaries per vault, and guardian recovery.

## Team

- **Mustywalletdev** ([GitHub](https://github.com/Mustywalletdev)) built every part:
  - product and design;
  - the Anchor program and its tests;
  - the Velocity and Pyth integration and the local fork;
  - the web app, the Cloudflare Worker, CI, deployment and both videos.

## Security notes

- **Devnet only.** No mainnet deployment, keys or funds.
- No keypairs or API keys are in the repository. Worker secrets stay on the server.
- Realized PnL is read and validated on-chain; transfers are capped by the amount withdrawn in the same transaction;
  vault funds move only under their rules.
- The program has not been audited. An external audit comes before any mainnet use.

## Links

- Live app: https://morrow.morrow-app.workers.dev
- Repository: https://github.com/Mustywalletdev/Morrow
- Program on Solana Explorer:
  https://explorer.solana.com/address/3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv?cluster=devnet
- Videos: [`video/pitch/`](video/pitch/) · [`video/technical/`](video/technical/)
- Velocity integration notes: [`docs/VELOCITY_SDK_NOTES.md`](docs/VELOCITY_SDK_NOTES.md)
