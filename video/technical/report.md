# MORROW technical walkthrough · report

**File:** `video/technical/technical.mp4` with burned-in captions, plus `video/technical/technical.srt`.
**Runtime:** 2:56.5 (limit 3:00).
**Script:** `video/technical/script.md` (timecode, voice-over, file:lines). **Brief:** `video/technical/brief.md`.

Only two things are on screen: the repository open in code-server, and code-server's own terminal. There is no product
UI, no animation and no overlay apart from the captions.

## Export (ffprobe)

| | Value |
|---|---|
| Video | H.264 High, 1920×1080, 30 fps, yuv420p, CRF 16, `+faststart` |
| Audio | AAC LC, 48 kHz, stereo, 192 kb/s target |
| Loudness | −16.3 LUFS integrated, −3.9 dBTP true peak (two-pass `loudnorm`, target −16 LUFS / −1 dBTP) |
| Size | 28.9 MB |

## Files and lines per scene

| Scene | Time | On screen |
|---|---|---|
| Explorer | 0:00–0:09 | Explorer: repository root, then `program/programs/morrow/src/` and `app/src/` expanded |
| Main flow | 0:09–0:41 | `app/src/hooks/useMorrow.ts:117-124`, `app/src/lib/allocation/buildAllocationTx.ts:69-71`, `app/src/lib/perps/velocity.ts:263-276`, `program/programs/morrow/src/instructions/allocate.rs:47-53` |
| Decisions | 0:41–1:58 | 1. trust no client number: `program/programs/morrow/src/velocity.rs:28-45`, `:46-65`<br>2. compose, don't call: `program/programs/morrow/src/instructions/allocate.rs:87-99`, `app/src/lib/allocation/buildAllocationTx.ts:71`<br>3. high-water mark: `program/programs/morrow/src/math.rs:24-49`, `program/programs/morrow/src/instructions/allocate.rs:121-127`, `app/src/lib/allocation/math.ts:24-36` |
| Hardest problem | 1:58–2:31 | `app/src/lib/perps/velocity.ts:42-47`, `app/worker/api.ts:104-123`, `app/src/lib/perps/velocity.ts:75-81`, `app/src/lib/allocation/buildAllocationTx.ts:72-92` |
| Tests | 2:31–2:48 | Terminal: `cd program && npm test` (30 passing), `cd ../app && npm test` (14 passed) |
| What's next | 2:48–2:56 | `app/src/lib/perps/types.ts:31-52` |

Every file:lines entry was checked against the frames of the export. The line numbers are the ones in the commit the
take was recorded on. `git status` showed no change under `app/` or `program/` after recording: the files are read-only
in the editor (`files.readonlyInclude`), and the take only opens files and selects lines.

## QA

- **Frames:** one frame every 2 s (89 frames) inspected. For each beat, the selected lines match the script. The
  terminal shows the typed commands and their real output. Captions never cover selected code.
- **Whisper WER:** 2.32% (faster-whisper small.en vs the caption script, 388 words). The differences:
  - "Velocity's" heard as "Velocity", twice;
  - "AMM" as "ANM" and "PnL" as "PL";
  - "high-water mark" written as "watermark";
  - "Pyth Pro" as "PithPro" and "LiteSVM" as "LightSVM".
- **Scorer:** `video/qa_wer.py` now reads code identifiers as the words spoken. On both sides, `buildAllocationTx`
  becomes "build allocation tx" and `read_settled_perp_pnl` becomes "read settled perp pnl". Letters spoken one by one
  are joined ("A M M" becomes "amm"), and apostrophes are dropped. The pitch scores the same under this scorer (1.60%).
- **Pace:** 366 words in 146 s of speech (150 wpm while speaking).

## Voice

- **Voice:** ElevenLabs **Eric** (`cjVigY5qzO86Huf0OWal`), model `eleven_v4`. It is the same voice as the pitch.
- **No audio tags.** Each beat was generated on its own (`work/beats.json`). The voice reads at about 143 wpm and is
  played at 1.05× (`atempo`, which keeps the pitch) so the cut fits under 3:00.
- **Phonetics in the TTS text only:**
  - "Build allocation T X", "Read settled perp P N L", "Plan allocation", "max total";
  - "A M M", "Lite S V M", "E D twenty-five five-nineteen", "Pith Pro", "dev net".

  The captions use the real spelling.

## Tools and versions

- code-server 4.117.0 (`--auth none`, bound to 127.0.0.1). Settings:
  - Default High Contrast theme, JetBrains Mono 22 px, line height 1.6, terminal font 20;
  - minimap, hovers, suggestions, chat and the activity bar off;
  - all files read-only.
- Playwright 1.63.0 with the pre-installed Chromium, recording at 1920×1080 with a device scale factor of 2.
- How the take moves around:
  - Quick Open (Ctrl+P) with the query typed at 10 characters a second, Go to Line (Ctrl+G), and Shift+Down to select
    the lines;
  - no scrolling during a sentence;
  - each step is written to a mark log (`raw/take.json`).
- ffmpeg 6.1.1 for the cut (straight cuts per segment plus the concat demuxer), the captions (`subtitles` filter on an
  ASS file: Inter 36 px in a dark box, at most 2 lines of 42 characters, bottom by default, top over the terminal
  output), the voice-over track, loudness and the export.
- faster-whisper 1.2.1 (small.en) and jiwer 4.0.0 for WER.

## Edit and cuts

The edit decision list is `video/technical/edl.py`; the timeline it wrote is `video/technical/work/timeline.json`. All
cuts are straight cuts. The cuts and the reasons for them:

- **Waits over 5 s were cut:**
  - the explorer clicks that open the folders (about 13 s);
  - the LiteSVM suite's run before its output;
  - the pause between the two test commands.
- **Quick Open:** each code beat keeps 0.5 s of the palette with the file name typed, then cuts to the selection
  landing. Beat b09 stays in the file b08 opened, so it has no palette.
- **One beat dropped:** b03, "Let's follow one save, from the tap to the vaults", was cut for runtime. It was recorded
  but did not fit under 3:00 with the rest.
- **Not shown:** the Rust unit tests (`cargo test --lib`, 6 passed) are cited in `brief.md` but not run on screen, for
  time. No devnet transactions or explorer pages appear: this video is code only.
