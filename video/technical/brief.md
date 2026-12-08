# MORROW technical walkthrough · brief

Shown with only a real editor (code-server) and a real terminal on the repository at the commit this video was
recorded from. No product UI, no animation. Line numbers below are for that commit.

## Main flow: one tap to saved

| Step | What happens | File:lines |
|---|---|---|
| 1 | The prompt's Confirm refreshes the preview and builds one transaction | `app/src/hooks/useMorrow.ts:117-124` |
| 2 | The preview predicts the profit: settled PnL plus closed-but-unsettled PnL, minus the high-water mark | `app/src/lib/allocation/buildAllocationTx.ts:31-55`, `app/src/lib/perps/velocity.ts:233-249` |
| 3 | The transaction is ordered: compute budget, optional Pyth update, Velocity steps, then `allocate` with `maxTotal` = the amount withdrawn | `app/src/lib/allocation/buildAllocationTx.ts:57-93` |
| 4 | The Velocity steps: create the owner's token account if needed, `updateAMMs`, `settlePNL` per closed market, `withdraw` | `app/src/lib/perps/velocity.ts:263-276` |
| 5 | The `allocate` instruction, its accounts and the vault pairs in `remaining_accounts` | `app/src/lib/morrow/client.ts:151-170`, `program/programs/morrow/src/lib.rs:49-54` |
| 6 | On-chain: read the PnL from the Velocity account, plan the split, transfer to each vault, move the high-water mark | `program/programs/morrow/src/instructions/allocate.rs:43-137` |

## Decisions and the alternatives

1. **Read profit from the Velocity account on-chain instead of taking it as an argument.**
   `read_settled_perp_pnl` (`program/programs/morrow/src/velocity.rs:28-66`) checks the owner program, the PDA
   for sub-account 0, the account size, the discriminator and the authority, then reads `settled_perp_pnl` at a
   fixed offset. A layout change fails the size or discriminator check, so the read fails closed. Alternative: a
   `pnl` argument from the client, which any client could inflate. Alternative: a CPI view into Velocity, which
   Velocity does not offer.
2. **Compose in one transaction instead of calling Velocity from the program.** The client puts Velocity's settle
   and withdraw before `allocate` (`buildAllocationTx.ts:71`). `allocate` transfers from the owner's own token
   account, signed by the owner (`allocate.rs:26-33`, `87-99`), and `max_total` equals the withdrawal, so it can
   never move more than was withdrawn. The program needs no authority over the trading account. Alternatives: a CPI
   into Velocity (MORROW would need to sign for the user's Velocity account), or two transactions (a window where
   funds have left Velocity but are not yet in vaults).
3. **A high-water mark instead of per-trade bookkeeping.** `plan_allocation` (`program/programs/morrow/src/math.rs:16-58`)
   offers only `pnl - hwm`, floors every amount and scales proportionally under the cap; `allocate.rs:121-127`
   moves the mark. After a loss nothing is offered until the trader is back above it. The TypeScript copy
   (`app/src/lib/allocation/math.ts:24-36`) is checked against the same fixtures
   (`program/tests/fixtures/allocation.json`), so the preview matches the chain.

## Hardest problem

Velocity's devnet oracles stopped updating, so every order and withdrawal failed its margin check with a stale
price. The fix uses Velocity's permissionless `postPythLazerOracleUpdate`:

- the Worker fetches one signed Pyth Pro update for the needed feeds (`app/worker/api.ts:104-129`);
- the client prepends the ed25519 verify and post instructions to the same transaction
  (`app/src/lib/perps/velocity.ts:69-81`);
- if the update would push the transaction past Solana's 1,232-byte limit it is built without it
  (`app/src/lib/allocation/buildAllocationTx.ts:72-92`);
- settling also needs the AMM updated in the same slot (`app/src/lib/perps/velocity.ts:268-273`).

## Proof: commands run in the terminal on camera

```
$ cd program && npm test
  ...
  30 passing (1s)

$ cd app && npm test
 Test Files  2 passed (2)
      Tests  14 passed (14)
```

Both were run in this session before recording and passed (program: 30 passing; app: 14 passed). The Rust unit
tests (`cargo test --lib`, 6 passed) are not shown on camera because the build step takes too long for the edit.

## What's next

Automatic saving after each winning close, and a second venue behind the same `PerpsVenue` interface
(`app/src/lib/perps/types.ts:31-71`).
