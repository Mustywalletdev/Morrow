# MORROW

MORROW is a perpetual-futures companion on Solana that turns winning trades into savings for the people you love.
You trade perps on [Velocity](https://velocity.exchange). When a trade realizes a profit, MORROW offers to send a share of
it, in one transaction, into **purpose vaults**: "Maya's Future" (only Maya can withdraw, and only after she turns 18),
"Property" (time-locked), "Personal savings" (flexible). Losses are never "saved", and the same profit is never offered
twice: a high-water mark (HWM) on realized PnL makes sure only *new* profit above the previous best counts.

## Where things run (read this first)

| Piece | Where | Status |
|---|---|---|
| MORROW Anchor program | **Solana devnet**, `3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv` | see [`docs/DEMO_RUN.md`](docs/DEMO_RUN.md) for the deploy signature |
| Program tests (spec tests 1–13 + fixtures) | LiteSVM, in CI and locally | 30 passing |
| Trading demo (open, close, settle, withdraw, allocate) | **localnet**: Velocity's real program on a local SVM with a controlled oracle | spec §10 steps 1–10 pass, scripted and in the browser |
| Frontend | Next.js, runs against localnet or devnet | `next build` passes |

**The trading demo does not run on devnet.** It runs against Velocity's real program binary (dumped byte for byte
from its devnet deployment, `vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P`) and MORROW's program, inside a local
LiteSVM. Devnet accounts (markets, state, mints) are cloned on first use, and the Pyth Lazer oracle accounts are written by
us with prices we control. A small "house" market maker posts post-only quotes so taker orders fill.

Why not devnet:

- Velocity's devnet markets read **Pyth Lazer** oracles, which need someone off-chain to push signed price updates.
  Nobody has pushed the SOL-PERP oracle since 3 Dec 2026 (`npm run smoke` prints its age), so Velocity rejects fills
  and settles on devnet. Pushing Lazer updates needs a Pyth access token, and we did not contact anyone outside.
- Velocity's AMM did not fill taker orders on the fork either ("AMM does not want to JIT make"), so a maker is needed.
  On a live venue that role is played by market makers and keepers; here it is `scripts/localnet/maker.ts`.

Everything MORROW-specific is real: the same program binary that is deployed on devnet, the same client code, the same
one-tap transaction `[compute budget, updateAMMs, settlePnl, withdraw, morrow.allocate]` executed by Velocity's own program.
Only the price feed and the counterparty are ours.

## How it works

- **Mode A: realized PnL read on-chain.** `allocate` reads `settled_perp_pnl` (i64, dUSDT base units, net of fees
  and funding) straight from the owner's Velocity `User` account (sub-account 0). The account is checked for program
  owner, PDA, size, discriminator, authority and sub-account id, so it cannot be forged
  ([`velocity.rs`](program/programs/morrow/src/velocity.rs), layout notes in
  [`docs/VELOCITY_SDK_NOTES.md`](docs/VELOCITY_SDK_NOTES.md)).
- **Allocation maths** (`math.rs`, mirrored in `app/src/lib/allocation/math.ts`, both checked against
  `program/tests/fixtures/allocation.json`): `eligible = max(0, pnl - hwm)`, `amount_i = floor(eligible * bps_i / 10_000)`;
  if the sum exceeds `max_total`, each is scaled to `floor(amount_i * max_total / sum)`. Then `hwm = pnl`.
- **One-tap transaction** (`app/src/lib/allocation/buildAllocationTx.ts`): settle the flat markets' PnL, withdraw
  `W = min(planned total, free collateral)` from Velocity to the owner's dUSDT account, and call
  `allocate(max_total = W)`, all atomic. `allocate` therefore never moves more than that transaction withdrew.
- **Vaults** are PDAs `["vault", owner, id]` holding a PDA token account. Withdrawal rules:
  Flexible = owner any time; TimeLocked = owner after unlock; Beneficiary = only the beneficiary, only after unlock (the
  owner never). Anyone can deposit (e.g. a grandparent). No other instruction moves vault funds.

## Run it

Requirements: Node 22. The program build and tests run in GitHub Actions (`.github/workflows/morrow-ci.yml`, pinned
Solana v2.3.13, Anchor 0.31.1, SBPF v3); the tests also run locally with Node only.

```bash
cd app && npm install
```

```bash
# 1. the localnet (terminal 1). Needs internet access to devnet RPC for cloning.
#    Put morrow.so (CI artifact "morrow-so") at app/.localnet/morrow.so, or set MORROW_SO;
#    once MORROW is on devnet the server dumps it from there automatically.
npm run localnet
```

```bash
# 2. the scripted demo (spec §10, steps 1-10); prints every signature
npm run demo:e2e
```

```bash
# 3. the app (terminal 2), then open http://localhost:3000 and pick the demo wallets in the header
NEXT_PUBLIC_CLUSTER=localnet npm run dev
```

Localnet controls: `npm run set-price -- SOL-PERP 70.5`, `npm run fund -- <pubkey> 10 20000`,
`npm run warp -- <seconds>` (jump the clock, e.g. past a vault's unlock date), `npm run localnet:info`.
On `/trade` the app has buttons for the oracle as well.

Program tests:

```bash
cd program && npm install && npm test   # needs target/deploy/morrow.so from `anchor build -- --arch v3` or CI
```

App unit tests (allocation maths against the shared fixtures, formatting): `cd app && npm test`.

Devnet checks: `cd app && npm run smoke` (read-only: MORROW deployed? Velocity markets load? oracle age).

## Layout

```
program/                     Anchor program (Rust) + LiteSVM tests (TypeScript)
  programs/morrow/src/       lib.rs, state.rs, math.rs, velocity.rs, instructions/*
  tests/                     morrow.test.ts (spec tests 1-13), fixtures/allocation.json, svm.ts adapter
app/
  src/lib/perps/             PerpsVenue interface + VelocityVenue (only place the Velocity SDK is used)
  src/lib/morrow/            MORROW client: instruction builders, fetchers, events, UI rules
  src/lib/allocation/        allocation maths + one-tap transaction builder
  src/hooks/                 useMorrowUser, useVaults, useVault, useVaultHistory, usePerps, useAllocationPreview, useSendTx
  src/app/                   routes /, /trade, /vaults, /vaults/[id], /settings (plain, unstyled)
  scripts/localnet/          LiteSVM JSON-RPC/WS server, oracle control, house maker
  scripts/demo-e2e.ts        spec §10 demo end to end
  scripts/deploy-program.ts  upgradeable-loader deploy with web3.js (devnet only)
  scripts/velocity-smoke.ts  read-only devnet checks
docs/VELOCITY_SDK_NOTES.md   Phase 0 findings (SDK APIs, account layout, devnet state)
docs/DEMO_RUN.md             recorded demo runs and signatures
```

## Deviations from the spec

- **Errors:** added `InvalidLockConfig`, `ZeroAmount` and `InvalidVelocityAccount` to the spec's 15.
- **`init_user` / `allocate`** take the Velocity `User` account (Mode A) instead of a PnL argument; `allocate` takes
  `max_total`, the amount withdrawn in the same transaction.
- **`PerpsVenue`** has a few extra read methods (`refresh`, `hasAccount`, `getCollateral`, `quoteDecimals`,
  `pnlAccount`, `markets`, `markPrice`). `getCumulativeRealizedPnl` returns settled PnL plus the PnL of flat
  positions that the transaction's settle step will add, i.e. exactly what `allocate` will read.
- **Taker orders** are `placeAndTake` with the resting orders of configured makers as `makerInfo` (the localnet house
  maker); Velocity's AMM did not fill on its own.
- **`/vaults/[id]`** takes the vault address, so beneficiaries and family can open a vault they do not own.
- **Browser bundle:** the SDK's own browser build stubs out Anchor's `Program`, so `VelocityClient` cannot be
  constructed there; `next.config.ts` maps the SDK to its Node build, which works in the browser.
- **Localnet demo wallets** (Daniel, Maya, Grandma) are browser-generated keys in `localStorage`, offered on localnet only.
- **Deploy** is done with `app/scripts/deploy-program.ts` from a sandbox (keypairs never leave it), because the
  environment could not write GitHub Actions secrets. The CI `deploy-devnet` job works too once the secrets exist.

## Known limitations

- Trading on devnet is blocked by the stale Pyth Lazer oracle (above). The app and the program work on devnet;
  `allocate` simply finds no realized profit to save until a trade settles.
- MORROW reads sub-account 0 only. Settling an *open* position elsewhere moves its unrealized PnL into
  `settled_perp_pnl`; the HWM still prevents double counting.
- Explorer links on localnet point at the Solana Explorer "custom RPC" mode, which needs the localnet to be reachable
  from your browser and does not support every RPC method the explorer calls.
- No mainnet. Roadmap only: automatic allocation, more venues, guardians, multiple beneficiaries, recurring deposits, yield.
