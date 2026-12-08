# MORROW pitch · report

**File:** `video/pitch/pitch.mp4` with burned-in captions, plus `video/pitch/pitch.srt`.
**Runtime:** 2:33.9 (limit 3:00; ends 26 s under).

## Export (ffprobe)

| | Value |
|---|---|
| Video | H.264 High, 1920×1080, 30 fps, yuv420p, CRF 18, `+faststart` |
| Audio | AAC LC, 48 kHz, stereo, 192 kb/s target |
| Loudness | −16.3 LUFS integrated, −3.8 dBTP true peak (two-pass `loudnorm`, target −16 LUFS / −1 dBTP) |
| Size | 33.2 MB |

## QA

- **Frames:** one frame every 2 s (77 frames) inspected. No scrollbars, banners or notifications. Captions never cover a
  click: where the action is in the bottom 15% (the oracle buttons and the Close button in the payoff), the caption
  moves to the top.
- **Whisper WER:** 1.60% (faster-whisper small.en vs the caption script, 312 words). The differences:
  - "Pyth" heard as "pith";
  - "Mustywalletdev" heard as "musty wallet dev";
  - one misheard word ("moving" heard as "saving").
- **Real product footage:** 152.5 s of 153.9 s (99%). The only non-product frame is the 1.4 s name card.
- **Pace:** 312 words in 114 s of speech (164 wpm while speaking). Pauses are left between sentences, so the overall
  rate is 122 wpm.
- **Features shown, checked against `brief.md`:**
  - activation, vault creation and splits, live on devnet;
  - the profitable close, the "Save $220.81?" prompt and the one-tap save, on the local fork;
  - the vault balance after the save;
  - on-chain stats and the Pyth live badge, on devnet;
  - the high-water-mark chart.

## Voice

- **Voice:** ElevenLabs **Eric** (`cjVigY5qzO86Huf0OWal`), model `eleven_v4`, through the `/with-timestamps` endpoint.
- **Shortlist** on the same test line:

  | Voice | WER | Pace |
  |---|---|---|
  | Eric | 0% | 190 wpm |
  | Chris | 0% | 194 wpm |
  | River | 0% | 190 wpm |

- **Why Eric:** Eric and River tied on pace, and Eric's read was the smoother and more trustworthy of the two.
- **TTS text:**
  - Phonetic spellings are used only in the TTS text: Morrow, Pith, dev net, twenty forty-two, Musty Wallet Dev.
  - Two audio tags: `[confident]` on the opening and `[warm]` on the close.
- **Placement:** the voice-over was generated per scene, then placed sentence by sentence from the alignment data, and
  the footage was cut to it.

## Tools and versions

- Playwright 1.63.0 with Chrome for Testing 158, recording at 1920×1080 with a device scale factor of 2. The cursor is
  eased (400–700 ms), typing runs at 10 characters a second, and each recording writes a click log.
- Remotion 4.0.549 (`video/remotion`), used only for:
  - zooms from the click log (at most 1.6×, 350 ms ease);
  - the click highlight and ripple;
  - callouts of 6 words or fewer;
  - captions (Inter 36 px, dark semi-opaque box, at most 2 lines of 42 characters);
  - the 1.4 s name card.
- ffmpeg 6.1.1 for clip conversion, the voice-over track, loudness and the export.
- faster-whisper 1.2.1 (small.en) and jiwer 4.0.0 for WER.
- Brand: Outfit and Inter, ink `#0b0b0c`, lime `#e2f163`, and the dawn artwork from `app/public/brand`.

## Edit and cuts

The edit decision list is `video/pitch/edl.py` and the Remotion timeline is `video/remotion/src/timeline.json`. Cuts and
the reasons for them:

- **The payoff runs on the local fork, not devnet.** Velocity's devnet market fills far from the reference price, so a
  devnet round trip loses money and cannot produce a profit to save. The fork runs Velocity's real program bytes; only
  the price feed and a maker are simulated. The voice-over says so ("we run Velocity's real trading program on a local
  fork"), and a callout reads "Local fork · real Velocity program".
- **The "Save $220.81?" prompt is held 2.5 s longer** by playing a still stretch of the same recording again (22.8–25.3 s,
  which is pixel-identical frame to frame), so the voice-over can read it. The tap, the confirmation and the saved state
  that follow play in real time.
- **Loading time was trimmed:**
  - the trade page's account load (the first 2 s of the payoff clip);
  - the GitHub skeleton;
  - the confirmation waits in vault creation (11.2–11.6 s).
- **No block explorer footage.** Solana Explorer, Solscan and Orb sit behind bot checks that I did not bypass. The "Why
  it works" scene shows the proof inside the product instead: on-chain stats and recent activity, and the Pyth live
  badge with its note.
- **No music.** The voice-over carries the piece, and the guidance allowed music only as an option.
- **Not shown or claimed:** a devnet profit, roadmap items as built, and mainnet.
