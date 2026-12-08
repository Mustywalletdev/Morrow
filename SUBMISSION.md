# MORROW · Hackathon submission

**Event:** Solana Perps and Prediction Markets Hackathon
**Live app (Solana devnet):** https://morrow.morrow-app.workers.dev
**Code:** https://github.com/Mustywalletdev/Morrow
**Program (devnet):** [`3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv`](https://explorer.solana.com/address/3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv?cluster=devnet)
**Videos:** [pitch](video/pitch/) · [technical walkthrough](video/technical/)

---

## One line

MORROW turns part of every winning perps trade into savings for the people you love, in one tap.

## Description

Traders are good at making money and bad at keeping it. A winning week usually ends with bigger positions, and the
profit goes back into the market. Taking money off the table means withdrawing, moving and splitting funds by hand,
at exactly the moment a trader would rather keep trading. So most never do it.

MORROW makes saving part of the trade itself. It sits beside a trading account on Velocity, a perpetual-futures
exchange on Solana. You create purpose vaults, such as a fund for your daughter, a deposit for a home or a rainy-day
pot, and decide what share of each new profit each vault receives. When you close a trade in profit, MORROW shows a
short prompt: "Save $220.81? Send $88.32 to Maya's Future, $88.32 to First home, $44.16 to Rainy day." One
confirmation sends a single Solana transaction that settles the profit on Velocity, withdraws the chosen share and
splits it across the vaults. Either every step happens or none does.

The rules live on-chain. MORROW reads your realized profit directly from your Velocity account instead of trusting
the app, and keeps a high-water mark so only new profit is ever offered: after a loss, nothing is offered until you
are back above your previous best. Each vault has a fixed withdrawal rule. A flexible vault is yours at any time, a
time-locked vault opens on a date you choose, and a beneficiary vault can only ever be withdrawn by the person it is
for. Anyone can add to any vault, so a grandparent can contribute to a child's fund with a shared link.

MORROW never holds keys and never moves money on its own. Every save is a transaction the trader signs.

## What we built during the hackathon

All of it was written between 6 and 8 December 2026.

- **An Anchor program** with six instructions (`init_user`, `create_vault`, `set_splits`, `allocate`, `deposit`,
  `withdraw`), deployed on Solana devnet. `allocate` validates the owner's Velocity account (program owner, address,
  size, discriminator, authority) before using its realized PnL, and can never move more than was withdrawn from
  Velocity in the same transaction.
- **30 program tests** in LiteSVM, covering the spec's 13 scenarios and shared fixtures that the TypeScript client
  checks too, so both sides compute the same split.
- **A one-tap transaction builder** that combines Velocity's settle and withdraw with MORROW's allocate, and stays
  under Solana's 1,232-byte limit.
- **Devnet trading that works while Velocity's own price feed is down:** each order first posts a fresh Pyth Pro
  price on-chain through Velocity's permissionless `postPythLazerOracleUpdate`.
- **A local fork** that runs Velocity's real program, copied byte for byte from devnet, next to MORROW's, so the full
  profit-and-save path can be shown on demand with a controlled price.
- **A web app** with a landing page, a trading page with live candles for five markets, vault creation and detail
  pages, split settings, live protocol statistics read from the chain, and a one-click devnet test wallet.
- **A Cloudflare Worker** that serves the app and a small API: market data, signed Pyth updates and a Helius RPC
  relay. The API keys stay on the server.
- **CI** that builds and tests the program and the site and deploys both, plus scripts for devnet runs, devnet trades
  and read-only smoke checks.

## Why Solana

Saving from a trade only works if it costs almost nothing and happens in the same moment as the trade. On Solana,
settle, withdraw and a three-way split fit in one atomic transaction that confirms in about a second and costs a
fraction of a cent, so saving $5 from a small win is as sensible as saving $500 from a big one. Velocity's accounts
are public, so MORROW's program can read a trader's realized profit directly instead of trusting an off-chain
report. Programs can own token accounts and enforce withdrawal rules themselves, which is what makes a beneficiary
vault trustworthy without a custodian. And Pyth's signed prices can be posted and used in the same transaction, which
kept devnet trading working when the exchange's own price feed stopped.

## What is live and what is simulated

- Live on devnet: the MORROW program, activation, vaults, splits, deposits, withdrawals, trading with posted Pyth
  prices, market data and usage statistics.
- On the local fork: the profitable close and the one-tap save. Velocity's devnet market fills far from the reference
  price, so a devnet round trip loses money and cannot produce the profit a save needs. The fork runs Velocity's real
  program; only the price feed and a small market maker are simulated.

## Team

- **Mustywalletdev** ([GitHub](https://github.com/Mustywalletdev)): product, Anchor program, web app, Worker and
  deployment.
