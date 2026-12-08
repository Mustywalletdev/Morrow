# MORROW technical walkthrough · script

Runtime 2:56.8. Voice: ElevenLabs Eric (eleven_v4, no audio tags), played at 1.05x. Only code-server and its terminal are shown; no file was edited. Captions use real spelling; the TTS text spells function names out ("read settled perp P N L", "Lite S V M").

## Explorer (0:00.0–0:09.0)

| Timecode | Voiceover | File:lines on screen |
|---|---|---|
| 0:00.3 | This is the MORROW repository. | Explorer: repository root |
| 0:03.2 | The Anchor program lives in program, and the web app and its Cloudflare Worker live in app. | Explorer: `program/programs/morrow/src/`, `app/` open |

## Main flow (0:09.0–0:41.1)

| Timecode | Voiceover | File:lines on screen |
|---|---|---|
| 0:10.2 | Confirm runs this hook. It refreshes the preview, then builds one transaction. | `app/src/hooks/useMorrow.ts:117-124` |
| 0:16.7 | buildAllocationTx orders it: the compute budget, Velocity's steps, then MORROW's allocate, capped at exactly the amount withdrawn. | `app/src/lib/allocation/buildAllocationTx.ts:69-71` |
| 0:27.2 | Velocity's steps update the AMM, settle the closed position's profit, and withdraw to the trader's own token account. | `app/src/lib/perps/velocity.ts:263-276` |
| 0:35.6 | On-chain, allocate reads that profit, plans the split, and transfers to each vault. | `program/programs/morrow/src/instructions/allocate.rs:47-53` |

## Decisions (0:41.1–1:58.5)

| Timecode | Voiceover | File:lines on screen |
|---|---|---|
| 0:42.3 | Decision one: never trust the app for the profit number. read_settled_perp_pnl checks the owner program, the address, the size and the discriminator, | `program/programs/morrow/src/velocity.rs:28-45` |
| 0:53.4 | then the authority, before it reads eight bytes at a fixed offset. If Velocity changes its layout, this fails closed. An amount passed in as an argument could be invented by any client. | `program/programs/morrow/src/velocity.rs:46-65` |
| 1:06.4 | Decision two: compose, don't call. MORROW never calls into Velocity. allocate transfers from the owner's own token account, which the owner signs for. | `program/programs/morrow/src/instructions/allocate.rs:87-99` |
| 1:18.0 | The client puts Velocity's settle and withdraw just before it, with maxTotal equal to the withdrawal. Everything lands, or nothing does. Two transactions would leave a gap where funds have left Velocity but are not saved. | `app/src/lib/allocation/buildAllocationTx.ts:71` |
| 1:32.4 | Decision three: a high-water mark, not per-trade bookkeeping. plan_allocation offers only profit above the mark, rounds every amount down, and scales them under the cap. | `program/programs/morrow/src/math.rs:24-49` |
| 1:44.9 | Then allocate moves the mark, so a loss is never saved, and the same profit can't be saved twice. | `program/programs/morrow/src/instructions/allocate.rs:121-127` |
| 1:52.9 | The TypeScript copy runs against the same fixtures, so the preview always matches the chain. | `app/src/lib/allocation/math.ts:24-36` |

## Hardest problem (1:58.5–2:31.0)

| Timecode | Voiceover | File:lines on screen |
|---|---|---|
| 1:59.7 | The hardest problem: Velocity's devnet oracles stopped updating, so every order and withdrawal failed its margin check. | `app/src/lib/perps/velocity.ts:42-47` |
| 2:08.6 | The fix uses Velocity's own permissionless instruction. The Worker fetches a signed Pyth Pro price update, | `app/worker/api.ts:104-123` |
| 2:16.8 | and the client posts it, after its ed25519 check, at the front of the same transaction. | `app/src/lib/perps/velocity.ts:75-81` |
| 2:24.6 | If that would push the transaction past Solana's limit of 1,232 bytes, it is built without it. | `app/src/lib/allocation/buildAllocationTx.ts:72-92` |

## Tests (2:31.0–2:48.0)

| Timecode | Voiceover | File:lines on screen |
|---|---|---|
| 2:31.6 | The program suite runs the compiled program in LiteSVM. | Terminal: `cd program && npm test` |
| 2:35.8 | Thirty tests: every scenario in the spec, plus the shared fixtures. | Terminal: LiteSVM suite output, `30 passing` |
| 2:43.5 | The app suite checks the TypeScript side: fourteen tests. | Terminal: `cd ../app && npm test`, `Tests 14 passed (14)` |

## What's next (2:48.0–2:56.8)

| Timecode | Voiceover | File:lines on screen |
|---|---|---|
| 2:49.2 | Next: automatic saving after each winning close, and a second venue behind this same perps interface. | `app/src/lib/perps/types.ts:31-52` |
