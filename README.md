# MORROW

**Turn winning trades into savings for the people you love.**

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
| Devnet deployment | In progress. Program ID `3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv`; signatures will be recorded in `docs/DEMO_RUN.md` |
| Frontend | Next.js app with all five routes; production build passes |
| End-to-end demo | Passes on the local Velocity fork, both scripted and through the UI in a browser |

### About the trading demo

The trading part of the demo runs on a **local fork**, not on public devnet. Velocity's devnet markets use Pyth Lazer
price feeds, and the SOL-PERP feed had not been updated for days when this was built, so devnet trades cannot fill.
`npm run smoke` shows the feed's current age.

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
  src/app/                      routes: /, /trade, /vaults, /vaults/[id], /settings
  src/hooks/                    all UI state and actions (pages hold no logic)
  src/lib/perps/                PerpsVenue interface and the Velocity implementation
  src/lib/morrow/               MORROW client: instructions, accounts, events
  src/lib/allocation/           allocation maths and the one-tap transaction builder
  scripts/localnet/             local Velocity fork: RPC server, oracle control, house maker
  scripts/demo-e2e.ts           the full demo, scripted
  scripts/devnet-vaults.ts      vault flows on public devnet (no trading)
  scripts/velocity-smoke.ts     read-only devnet health check
  scripts/deploy-program.ts     devnet deploy without the Solana CLI

docs/VELOCITY_SDK_NOTES.md      how MORROW integrates with Velocity (APIs, account layout, findings)
.github/workflows/morrow-ci.yml build, test and deploy pipeline
```

---

## Getting started

**Requirements:** Node.js 22 and internet access to the Solana devnet RPC (the local fork clones accounts from it).
Building the program needs Solana 2.3.13 and Anchor 0.31.1; CI does this for you, and the built `morrow.so` is
published as the `morrow-so` workflow artifact.

```bash
cd app
npm install
```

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
| `NEXT_PUBLIC_CLUSTER` | `devnet` | `localnet` (local fork) or `devnet` |
| `NEXT_PUBLIC_RPC_URL` | per cluster | RPC endpoint |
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

- Trading on public devnet is blocked while Velocity's devnet price feed is stale. Vaults, deposits, withdrawals and
  onboarding work on devnet (`app/scripts/devnet-vaults.ts`).
- Only Velocity sub-account 0 is read.
- Allocation is always confirmed by the user; nothing moves automatically.

## Roadmap

Automatic allocation, more venues, guardian recovery, multiple beneficiaries, recurring deposits and yield on vault
balances.
