# MORROW pitch video · brief

## Product
**MORROW** saves part of every winning perps trade into purpose vaults, in one tap, with the rules enforced by a
Solana program.

## Who it is for
Retail traders on Solana perpetual-futures venues (MORROW integrates Velocity) who want some of their wins to outlast
the next trade: parents saving for a child, people saving for a home deposit, anyone who wants a buffer.

## The pain
Traders rarely take money off the table while they are ahead. Profit gets re-risked, and moving money out by hand
(withdraw, transfer, split) takes several steps at the moment they would rather keep trading.

## Why now
Solana perp DEX volume hit a record in Q2 2026. Reports put it at about $147B to $183B for the quarter, and the
sources disagree, so the video quotes no figure ([PrimeXBT](https://primexbt.com/news/solana-dexs-post-record-183-2-billion-in-q2-2026-perpetual-futures-volume/),
[KuCoin](https://www.kucoin.com/news/flash/solana-hits-147b-in-q2-2026-perpetual-futures-trading-volume)).
Much of that activity is retail. More people are trading perps on-chain than ever, and none of the venues help them
keep what they win.

## The aha
Close a winning trade, and MORROW immediately asks: "Save $220.81? Send $88.32 to Maya's Future, $88.32 to First
home, $44.16 to Rainy day." One tap sends one transaction that settles, withdraws and splits, and the vault grows.

## Team (from git history on `main`)
- **Mustywalletdev**: every commit on `main` (34 commits, 6–8 Dec 2026): the Anchor program and tests, the web app,
  the Velocity and Pyth integration, the Cloudflare Worker, CI and deployment.

## Confirmed working (shown in the video)
| Feature | Where verified |
|---|---|
| Landing page, purpose pillars, live chart | Live site, recorded 8 Dec 2026 |
| Activate MORROW (init_user) | Devnet, live site, recorded transaction confirmed |
| Create vault "Maya's Future" (time-locked 2042) | Devnet, live site, confirmed |
| Save splits 10% | Devnet, live site, confirmed |
| Open 400 SOL long, price +4%, close at +$883.24 realized | Local fork (Velocity's real program, controlled oracle), confirmed |
| One-tap save $220.81 across three vaults, one transaction | Local fork, confirmed; HWM moved $0 → $883.24 |
| Vault page showing the saved balance | Local fork |
| Devnet order transaction with a posted Pyth price | Devnet transaction `3fam9kan…` (ed25519 verify, postPythLazerOracleUpdate, placeAndTake) |

## Banned from the video (broken, unfinished or not possible)
- A profitable trade on **devnet**: Velocity's devnet market fills about 10% from the oracle price, so every devnet round
  trip loses money (tested 8 Dec: long filled at $65.84 against a $59.78 oracle). The profit step is shown on the
  local fork and said so on screen and in the voiceover.
- Automatic saving, more venues, prediction markets, yield: roadmap only. Mentioned as "next", never shown.
- Mainnet: not deployed. Never implied.

## Time limit
The hackathon's video rules were not found (search: Solana Perps and Prediction Markets Hackathon), so the default
3:00 applies; the cut ends at most at 2:57.
