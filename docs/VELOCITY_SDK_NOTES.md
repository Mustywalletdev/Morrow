# MORROW · Velocity SDK integration notes

SDK: `@velocity-exchange/sdk@0.27.0` (IDL `velocity` v2.169.0). Velocity is a fork of Drift v2
(docs: "Migrating from Drift"). All file references are inside
`node_modules/@velocity-exchange/sdk/lib/node/`. Everything below was checked against the SDK
source **and** against live devnet state on 2026-12-07 unless marked otherwise.

| Fact | Value | Source |
|---|---|---|
| Velocity program ID (devnet = mainnet) | `vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P` | `config.js` `configs.devnet.VELOCITY_PROGRAM_ID` |
| dUSDT mint | `GqmEqYsy8EyvofDpmtFxK8zhYrgWgNokAtYoduQdL7v6` | `config.js` `QUOTE_MINT_ADDRESS`; spot market 0 in `constants/spotMarkets.js` |
| dUSDT decimals | **6** (read from mint on devnet; app must still read it at runtime) | `getMint()` on devnet |
| Faucet program | `V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB` | `idl/token_faucet.json` `address`; faucet config PDA `467z7AR8…` exists on devnet |
| Faucet mint-authority PDA | `DNcMAPH3Fh65u8Yt3xzNequm8HM6BQasYsxJUSWXGMb2` (= dUSDT mint authority on devnet) | `TokenFaucet.getMintAuthority()` |
| SOL-PERP | perp market index **0**, oracle `2k3UHX6e…` (Pyth Lazer) | `constants/perpMarkets.js` `DevnetPerpMarkets` |

## 1. Client and trading-account init

- `new VelocityClient({ connection, wallet, env: 'devnet', accountSubscription: { type: 'polling', accountLoader: new BulkAccountLoader(connection, 'confirmed', 1000) } })`, then `await client.subscribe()` (returns `false` instead of throwing). README "Quickstart".
- `client.getInitializeUserAccountIxs(subAccountId = 0, name?)` → `[TransactionInstruction[], userAccountPubkey]` (`velocityClient.d.ts:406`). Includes `initializeUserStats` when needed.
- One-shot alternative: `createInitializeUserAccountAndDepositCollateralIxs(amount, userTokenAccount, marketIndex = 0, …)` (`velocityClient.d.ts:1497`).
- User account PDA: `["user", authority, sub_account_id: u16 LE]` — `getUserAccountPublicKeySync(programId, authority, subAccountId)` (`addresses/pda.js:90`).
- Node note: behind an HTTPS proxy, run Node with `NODE_USE_ENV_PROXY=1` or `fetch` will not use it.

## 2. dUSDT collateral

- Mint: `new TokenFaucet(connection, wallet, FAUCET_PROGRAM_ID, DUSDT_MINT).createAssociatedTokenAccountAndMintToInstructions(user, amount)` → `[ata, createAtaIx, mintToIx]` (`tokenFaucet.d.ts:29`). `mintToUser` is permissionless; it is in routine use on devnet (seen in recent SOL-PERP market transactions).
- Deposit: `client.getDepositTxnIx(amount, 0, userAta)` (`velocityClient.d.ts:1304`) or `client.deposit(...)` (sends).
- Devnet SOL: **the RPC airdrop is closed** (`requestAirdrop` → 410 "RPC faucet is closed… use https://faucet.solana.com"). Wallets must be funded by hand.

## 3. Open / close positions

- Order params: `getMarketOrderParams({ marketIndex, direction: PositionDirection.LONG|SHORT, baseAssetAmount })` (`orderParams.d.ts`), base in `BASE_PRECISION` (1e9).
- Immediate fill attempt: `client.getPlaceAndTakePerpOrderIx(orderParams, makerInfo?, …)` (`velocityClient.d.ts:2868`). `placePerpOrder` only rests the order for keepers/JIT makers to fill.
- Partial close: the same call with the opposite direction, `reduceOnly: true` and a smaller `baseAssetAmount`. Full close: `closePosition(marketIndex)` exists but **sends the transaction itself** (`velocityClient.d.ts:3083`); the venue adapter will build a reduce-only `placeAndTake` instruction instead so we keep control.

## 4. Cumulative realized net PnL — **on-chain field, yes**

`User.settled_perp_pnl: i64`, `QUOTE_PRECISION` (1e6 = dUSDT base units), signed, documented as
"fees (taker fee, maker rebate, referrer reward, filler reward) and pnl for perps" (`types.d.ts:1785`).
Funding is folded into a position's `quote_asset_amount`, so it is included once settled.

- It only moves when PnL is **settled** into the quote spot balance (`settle_pnl`), which is also what makes profit withdrawable. Realized-but-unsettled PnL is not counted until settled, so the allocation transaction must settle first: `client.settlePNLIx(userPk, userAccount, marketIndex)` (`velocityClient.d.ts:3300`). Settle is permissionless, and the owner may settle even when the oracle is `StaleForMargin` (docs, "PnL & Risk").
- Caveat: `settle_pnl` on an **open** position also settles its unrealized PnL into the balance. MORROW's client only settles markets where the position is flat, so the number we read is realized PnL. If a user settles an open position elsewhere, that cash enters the count; the HWM still prevents any double counting.

### Account layout (zero-copy, `#[repr(C)]`, 4,496 bytes including the 8-byte discriminator)

| Field | Byte offset | Type |
|---|---|---|
| discriminator | 0 | `[159,117,95,227,239,151,58,236]` (`idl/velocity.json` accounts `User`) |
| `authority` | 8 | `Pubkey` |
| `total_deposits` | 4392 | `u64` |
| **`settled_perp_pnl`** | **4416** | **`i64`** |
| `sub_account_id` | 4466 | `u16` |

Offsets derived by running the SDK's own decoder (`decode/user.js`) and agree with `memcmp.js`
("current Velocity layout is 4496 bytes", `status` at 4468). **Verified on devnet**: for 5 real
`User` accounts, the raw `i64` at 4416 equalled the SDK-decoded `settledPerpPnl`, and the PDA
re-derived from `(authority@8, sub_account_id@4466)` matched the account address.

## 5. Free collateral / max withdrawable

- `user.getFreeCollateral('Initial')` → BN, `QUOTE_PRECISION`, may be negative (`user.d.ts:266`).
- `user.getWithdrawalLimit(0, /*reduceOnly*/ true)` → max dUSDT withdrawable without borrowing, in mint precision (`user.d.ts:1003`). **This is the value to use as `max_total`.**
- `user = client.getUser(subAccountId)` (`velocityClient.d.ts:1028`).

## 6. Withdraw as a raw instruction

- `client.getWithdrawIx(amount, 0, userTokenAccount, reduceOnly, subAccountId)` → one `TransactionInstruction` (`velocityClient.d.ts:1613`). Funds land in `userTokenAccount`, the owner's dUSDT ATA (`client.getAssociatedTokenAccount(0)`).
- `getWithdrawalIxs(...)` adds create-ATA-if-missing (`velocityClient.d.ts:1568`).
- Needs the owner as signer (delegates cannot withdraw). Positive PnL must be settled first (§4).
- Composable allocation transaction: `[computeBudget, settlePNLIx(market) per flat market, getWithdrawIx(total, 0, ownerAta, true), morrow.allocate(...)]`.

## 7. Mint and decimals

`GqmEqYsy8EyvofDpmtFxK8zhYrgWgNokAtYoduQdL7v6`, 6 decimals (live mint read). Mint authority is the faucet PDA above.

## Decision point: Mode A or Mode B?

**Mode A (verified) is possible: yes.** The `User` account is owned by the Velocity program, has a
fixed repr(C) layout and a deterministic PDA. MORROW can check `owner == VELOCITY_PROGRAM_ID`, the
discriminator, `authority == signer` and the PDA, then read `settled_perp_pnl` at byte 4416. Because
the settle and withdraw instructions run earlier in the same transaction, `allocate` reads the
post-settle value. Risk: a future Velocity upgrade that changes the layout would break the read;
we guard with the discriminator and account-size checks and fail closed.

## BLOCKER found: devnet SOL-PERP does not fill right now

Checked 2026-12-07 ~06:50 UTC:

- SOL-PERP Pyth Lazer oracle last posted ~1.32M slots ago (publish time ≈ 3.7 days old); BTC and ETH are the same; spot-0 (dUSDT) oracle delay ≈ 11.9M slots.
- Recent devnet `PlaceAndTakePerpOrder` and `FillPerpOrder` transactions by other users succeed as transactions but log
  `AMM cannot fill order: oracle not valid for low risk fills` … `no fulfillment methods found`
  (e.g. `RbZ3KpaKgHuD8TEUXQCHykVp5xSVg4s83FFfNiiq8Vpjv8gEEj3sV71Luiu6Enmag1T8UCh371fmwkcV77SJrxp`). Orders are not filled.
- Posting a fresh price ourselves (`getPostPythLazerOracleUpdateIxs`, `velocityClient.d.ts:4142`) needs a Pyth-signed Lazer message, which needs a Pyth Lazer access token (`pyth/pythLazerSubscriber.d.ts`, constructor `token`).
- Not yet tested (needs a funded wallet): whether `withdraw` of dUSDT also fails margin checks while the quote oracle is stale.

Until the oracle is fresh, demo step 6 (open and close a SOL long at a profit) cannot be done on devnet.
