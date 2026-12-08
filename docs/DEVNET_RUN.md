# MORROW · Devnet run log

Everything in the demo that doesn't need a trade fill, run on public Solana devnet against the deployed program
`3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv` with `app/scripts/devnet-vaults.ts` on 7 Dec 2026.

Wallet: `8iVexRy7BYekYm2D7hNVLT69ZTHkCWXLgHuRDtUQLJPb`

| Step | Result |
|---|---|
| faucet: 1,000 dUSDT to the wallet | [2xojKZrYeZRAMKUA…](https://explorer.solana.com/tx/2xojKZrYeZRAMKUAYXZEn7MzRfq6J3NCGNmowXH1whHr2QVQvokh327u8WgBHDeQV9p6ayJeEnbJd4Z5Se8VTXbd?cluster=devnet) |
| onboard: create Velocity account + init_user (one transaction) | [4R4AXbhzCr4H8Kmz…](https://explorer.solana.com/tx/4R4AXbhzCr4H8KmzUDsLhfgXuTHNjMpkjiVwXa8w8Mh4rNunSAQMESd6rnChrwqRftHH4p1HUPXDN3Hniprewqxj?cluster=devnet) |
| UserConfig | HWM $0.00 = Velocity settled_perp_pnl $0.00 read on-chain from FCqYLZkWZx3KosFt4qapRVjQV5j1E6DLgLhXBnGwWsJn |
| create_vault "Maya's Future" (beneficiary) | [2LvDXD4ZtiRHhoFs…](https://explorer.solana.com/tx/2LvDXD4ZtiRHhoFs3WquqBihsqyn7h7GT9iXobB66hfPhiASssnLMrmnkmhZfomCS4Y3Ez1brWK3nX3cJfA8V2RC?cluster=devnet) |
| create_vault "Property" (timeLocked) | [25zryoEBa8NeHv7u…](https://explorer.solana.com/tx/25zryoEBa8NeHv7uJbU3ZraxB6Gi4NuZdJKty4MTBoLeo8rNLDrzb282Ap6qxWdu6nnTpxDZn7nLE2WYAHqHo2FF?cluster=devnet) |
| create_vault "Personal savings" (flexible) | [bZNdsbA8TZB9mZwG…](https://explorer.solana.com/tx/bZNdsbA8TZB9mZwGuZUmQ3ygkfL2V567drK7296Sx9VjXYJbS5h2Jp4NoW1n7eQ17EeUg3713TwuQLaWMJZPRK4?cluster=devnet) |
| set_splits 10% / 10% / 5% | [457XqJyGLCyogGmT…](https://explorer.solana.com/tx/457XqJyGLCyogGmToUSTX25DqA5Q1D1LsmcgDBgGqbsttJ5khD8LkR3Q39cHzBf6Zgz2b542m1zZAHsYW1o97BE2?cluster=devnet) |
| allocation preview with no realized profit | no prompt: No realized profit above your high-water mark yet. |
| deposit $50 into Maya's Future (anyone may deposit) | [2oDPqGNmZ9yZG3Ba…](https://explorer.solana.com/tx/2oDPqGNmZ9yZG3BaJTCrSW9kvLULXMSHeM238CQ8hRymSiUwihwb5Uvjsc1nTmAWEYU8GHf7KtzihHsW1CYz8i7a?cluster=devnet) |
| deposit $20 into Personal savings | [239869Y27M3w2Ho1…](https://explorer.solana.com/tx/239869Y27M3w2Ho1Tsqs9v5dJgX2yXALiCvTsE5SsTBGGVZXqqunwu91Bh15AeaanyCgzRzuwBvDdsHUgrwNDxRk?cluster=devnet) |
| owner withdraws $5 from Personal savings (flexible: allowed) | [3vkT18oVFJairZNy…](https://explorer.solana.com/tx/3vkT18oVFJairZNyYzNTzheJ4Uw2w2X9vHXenP5oHdE5CcdhPT6C5UV27W29QhYdyd6pKGueSQJXCBXm5YGPuHPk?cluster=devnet) |
| owner tries to withdraw from Maya's Future: rejected on-chain | [2fnNWyraPnSahuyn…](https://explorer.solana.com/tx/2fnNWyraPnSahuyntRtAHMK2JKeQJEYBeeNLhHGo8KYeC8cEGCvU7R2gyKj4gVfKsVaEDiXDbVeAAN3heDA4hsih?cluster=devnet) · Unauthorized; UI: "Only the beneficiary can withdraw" |
| vault "Maya's Future" CcQhQxKeoFs7rdrtnYK9sbnpKtKQuEKkN23ooPp4TJqD | balance $50.00; history: deposited $50.00, created $0.00 |
| vault "Property" 7B4posXVF4wuPJRSYEumG7DsYW7jHwoS3bdC5if6DTEa | balance $0.00; history: created $0.00 |
| vault "Personal savings" 7XzMDJxMm5K6mGbunv8spk3ktvDKfXpXWHXmwg6mgYXp | balance $15.00; history: withdrawn $5.00, deposited $20.00, created $0.00 |

Smoke check (`npm run smoke`) at the same time:

```
PASS  MORROW program 3UHkafTWffRtaaw9DgYbo21veA2ZC4ooiazBVyFFWVGv is deployed and executable
PASS  Velocity devnet: 3 perp markets (SOL-PERP, BTC-PERP, ETH-PERP)
PASS  quote mint GqmEqYsy8EyvofDpmtFxK8zhYrgWgNokAtYoduQdL7v6
INFO  SOL-PERP oracle 2k3UHX6ehRFzx5fTVvbL6FwXhMjkucjJDL9MuVKLo8TV: $65.9870, published 2026-12-03T14:29:02.600Z (5652.1 min ago)
INFO  oracle is stale: Velocity devnet fills fail; use the localnet (npm run localnet)
```

The vaults can be opened on the live site, for example
https://morrow.morrow-app.workers.dev/app/vault?address=CcQhQxKeoFs7rdrtnYK9sbnpKtKQuEKkN23ooPp4TJqD.
