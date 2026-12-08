"""Pitch edit decision list.

Builds video/remotion/src/timeline.json (footage segments, zooms, clicks, callouts,
captions), video/pitch/work/vo.wav (voice-over slices placed on the timeline) and
video/pitch/pitch.srt from the raw recordings' click logs and the ElevenLabs
alignment data. Run from the repo root: python3 video/pitch/edl.py
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "video/pitch/raw"
WORK = ROOT / "video/pitch/work"
FPS = 30

SCENES = {s["id"]: s for s in json.load(open(WORK / "scenes.json"))}
ALIGN = {k: json.load(open(WORK / f"{k}.align.json")) for k in SCENES}
EVENTS = {p.stem: json.load(open(p))["events"] for p in RAW.glob("*.json")}


def vo_span(vid, phrase):
    """Start/end seconds of `phrase` inside the TTS text of voice clip `vid`."""
    a = ALIGN[vid]
    text = "".join(a["characters"])
    i = text.index(phrase)
    j = i + len(phrase) - 1
    start = max(0.0, a["character_start_times_seconds"][i] - 0.05)
    end = a["character_end_times_seconds"][j] + 0.12
    if j + 1 < len(text):
        nxt = text.find(next((c for c in text[j + 1:] if c.strip()), " "), j + 1)
        end = min(end, a["character_start_times_seconds"][nxt] - 0.01)
    return start, end


segments, vo, captions, callouts, clicks = [], [], [], [], []
T = 0.0  # timeline cursor in seconds
scene_marks = []


def seg(clip, a, b, zooms=(), caption_pos="bottom"):
    """Append footage clip[a:b]; zooms are (clip_t0, clip_t1, cx, cy, scale)."""
    global T
    at = T
    s = dict(clip=clip, src=a, dur=round(b - a, 3), at=round(at, 3), captionPos=caption_pos, zooms=[])
    for z0, z1, cx, cy, sc in zooms:
        s["zooms"].append(dict(t0=round(at + z0 - a, 3), t1=round(at + z1 - a, 3), cx=cx, cy=cy, s=sc))
    for e in EVENTS[clip]:
        if e["type"] == "click" and a <= e["t"] < b:
            bx = e["box"]
            clicks.append(dict(t=round(at + e["t"] - a, 3), x=bx["x"] + bx["w"] / 2, y=bx["y"] + bx["h"] / 2, seg=len(segments), label=e["label"]))
    segments.append(s)
    T = at + (b - a)
    return s


def clip_t(s, t):
    """Timeline time of clip time t within segment s."""
    return s["at"] + (t - s["src"])


def say(vid, phrase, at, cap):
    """Place the slice of voice clip `vid` that speaks `phrase` at timeline time `at`."""
    a, b = vo_span(vid, phrase)
    vo.append(dict(vid=vid, src=round(a, 3), dur=round(b - a, 3), at=round(at, 3)))
    captions.append(dict(start=at, end=at + (b - a), text=cap))
    return at + (b - a)


def callout(at, dur, text):
    assert len(text.split()) <= 6, text
    callouts.append(dict(at=round(at, 3), dur=dur, text=text))


# ---- 1 · Intro (0:00–0:13) -------------------------------------------------
scene_marks.append(("Intro", T))
s = seg("s1-intro", 1.0, 13.8)
t = say("v1", "This is Morrow.", s["at"] + 0.5, "This is MORROW.")
t = say("v1", "It saves part of every winning trade for the people you love.", t + 0.3, "It saves part of every winning trade for the people you love.")
t = say("v1", "Close a trade in profit, tap once, and a share of it moves into vaults with rules that live on Solana.", t + 0.25,
        "Close a trade in profit, tap once, and a share of it moves into vaults with rules that live on Solana.")

# ---- 2 · Hook (0:13–0:36) --------------------------------------------------
scene_marks.append(("Hook", T))
s = seg("s4-why", 11.0, 20.8)
t = say("v2", "Traders are good at making money, and bad at keeping it.", s["at"] + 0.4, "Traders are good at making money and bad at keeping it.")
t = say("v2", "A good week usually ends with bigger positions, and the profit goes back into the market.", t + 0.55,
        "A good week usually ends with bigger positions, and the profit goes back into the market.")
s = seg("s2-hook", 4.0, 15.9)
t = say("v2", "Taking money out means withdrawing, moving, and splitting it by hand, right when you would rather keep trading.", s["at"] + 0.25,
        "Taking money out means withdrawing, moving and splitting it by hand, right when you would rather keep trading.")
t = say("v2", "So most people never do.", t + 0.3, "So most people never do.")
t = say("v2", "Morrow makes saving part of the trade.", t + 0.3, "MORROW makes saving part of the trade.")

# ---- 3 · Aha (0:36–1:44) ---------------------------------------------------
scene_marks.append(("Aha", T))
s = seg("aha1-activate", 1.4, 12.0, zooms=[(6.8, 11.0, 560, 640, 1.4)])
callout(s["at"] + 0.3, 2.8, "Live on Solana devnet")
say("v3a", "Here is the live app, on Solana dev net.", s["at"] + 0.35, "Here is the live app on Solana devnet.")
say("v3a", "Activate once, and Morrow records your starting point, so only new profit ever counts.", clip_t(s, 6.85),
    "Activate once, and MORROW records your starting point, so only new profit ever counts.")
s = seg("aha2-vault", 5.9, 11.2, zooms=[(6.9, 11.2, 960, 600, 1.2)])
say("v3a", "Create a vault called Maya's Future,", clip_t(s, 7.6), "Create a vault called Maya's Future,")
s = seg("aha2-vault", 11.6, 19.3, zooms=[(11.6, 19.0, 960, 600, 1.2)])
say("v3a", "locked until twenty forty-two.", clip_t(s, 13.3), "locked until 2042.")
s = seg("aha3-splits", 4.6, 11.4, zooms=[(5.4, 11.2, 1010, 450, 1.35)])
say("v3a", "Then send it ten percent of every win.", clip_t(s, 5.6), "Then send it ten percent of every win.")

# the payoff runs on the local fork (real Velocity program, controlled price)
s = seg("aha4-trade", 2.0, 10.9, zooms=[(6.2, 10.9, 1388, 430, 1.4)])
t = say("v3b", "Now, the payoff.", s["at"] + 0.05, "Now the payoff.")
t = say("v3b", "To control the price, we run Velocity's real trading program on a local fork.", t + 0.15,
        "To control the price, we run Velocity's real trading program on a local fork.")
callout(t - 4.2, 4.0, "Local fork · real Velocity program")
say("v3b", "Open a four hundred Sol long.", max(t + 0.15, clip_t(s, 8.75)), "Open a 400 SOL long.")
s = seg("aha4-trade", 12.5, 19.4, zooms=[(12.5, 15.7, 720, 930, 1.4)], caption_pos="top")
say("v3b", "The price rises four percent.", clip_t(s, 13.0), "The price rises four percent.")
s = seg("aha4-trade", 21.4, 22.8, zooms=[(21.4, 22.8, 1000, 950, 1.35)], caption_pos="top")
c_start = s["at"]
say("v3b", "Close the trade, and Morrow sees eight hundred and eighty-three dollars of new profit.", clip_t(s, 21.45),
    "Close the trade, and MORROW sees $883 of new profit.")
# the prompt is static from 22.8s to 25.3s; it is shown for longer by repeating that still stretch once
s = seg("aha4-trade", 22.8, 25.3, zooms=[(22.8, 25.3, 770, 350, 1.2)])
s = seg("aha4-trade", 22.8, 29.93, zooms=[(22.8, 26.6, 770, 350, 1.2), (27.0, 29.93, 770, 690, 1.35)])
say("v3b", "Save two hundred and twenty dollars?", clip_t(s, 23.7), "Save $220?")
say("v3b", "One tap.", clip_t(s, 25.8), "One tap.")
t = say("v3b", "Settled, withdrawn, and split across three vaults, in a single transaction.", clip_t(s, 26.75),
        "Settled, withdrawn and split across three vaults, in a single transaction.")
callout(clip_t(s, 27.1), 2.7, "One transaction · three vaults")
s = seg("aha5-vault", 1.3, 10.4, zooms=[(3.8, 5.0, 550, 320, 1.35), (5.6, 10.4, 770, 300, 1.3)])
say("v3b", "Maya's Future just grew.", max(t + 0.4, clip_t(s, 5.6)), "Maya's Future just grew.")

# ---- 4 · Why it works (1:44–2:07) ------------------------------------------
scene_marks.append(("Why it works", T))
s = seg("s4-why", 3.0, 9.9)
t = say("v4", "Why it works.", s["at"] + 0.4, "Why it works.")
t = say("v4", "Morrow reads your profit straight from your Velocity account, on chain, not from the app.", t + 0.35,
        "MORROW reads your profit straight from your Velocity account on-chain, not from the app.")
s = seg("s2-hook", 16.9, 25.1, zooms=[(17.6, 25.1, 960, 300, 1.5)])
say("v4", "It saves only profit above your last high, so after a loss, nothing is offered until you win it back.", s["at"] + 0.5,
    "It saves only profit above your last high, so after a loss nothing is offered until you win it back.")
s = seg("s4-why", 14.2, 21.9, zooms=[(14.4, 17.0, 500, 240, 1.6), (17.2, 21.9, 1390, 590, 1.6)])
say("v4", "And on dev net, every order carries a fresh Pith price, signed and posted in the same transaction.", s["at"] + 0.4,
    "And on devnet, every order carries a fresh Pyth price, signed and posted in the same transaction.")
callout(clip_t(s, 17.6), 3.6, "Pyth price posted on-chain")

# ---- 5 · Team (2:07–2:21) --------------------------------------------------
scene_marks.append(("Team", T))
s = seg("s5-team", 5.2, 18.6)
callout(s["at"] + 0.4, 3.2, "github.com/Mustywalletdev/Morrow")
t = say("v5", "Morrow was built in three days by one developer, Musty Wallet Dev:", s["at"] + 0.6,
        "MORROW was built in three days by one developer, Mustywalletdev:")
say("v5", "the Anchor program and its thirty tests, the web app, the Velocity integration, and the edge API.", t + 0.15,
    "the Anchor program and its thirty tests, the web app, the Velocity integration and the edge API.")

# ---- 6 · Vision (2:21–end) -------------------------------------------------
scene_marks.append(("Vision", T))
s = seg("s6-vision", 1.0, 6.4)
t = say("v6", "Next:", s["at"] + 0.4, "Next:")
t = say("v6", "optional automatic saving after every winning close, more venues, and prediction market winnings too.", t + 0.1,
        "optional automatic saving after every winning close, more venues, and prediction-market winnings too.")
s = seg("s6-vision", 9.9, 13.6)
t = say("v6", "Every win can leave something for tomorrow.", t + 0.4, "Every win can leave something for tomorrow.")
s = seg("s6-vision", 15.2, 21.6)
t = say("v6", "Save from the wins, not the paycheck.", max(t + 0.5, s["at"] + 0.3), "Save from the wins, not the paycheck.")
t = say("v6", "Morrow.", t + 0.35, "MORROW.")
name_card = dict(at=round(T, 3), dur=1.4)
TOTAL = round(T + name_card["dur"], 3)
assert t < T + 0.6, (t, T)


# ---- captions: chunk to max 2 lines x 42 chars ------------------------------
def wrap(text, width=42):
    words, lines, cur = text.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    lines.append(cur)
    return lines


def balanced(text):
    """Two lines of similar length when the text needs two lines."""
    lines = wrap(text)
    if len(lines) != 2:
        return lines
    words, best = text.split(), None
    for k in range(1, len(words)):
        a, b = " ".join(words[:k]), " ".join(words[k:])
        if len(a) <= 42 and len(b) <= 42:
            score = abs(len(a) - len(b))
            if best is None or score < best[0]:
                best = (score, [a, b])
    return best[1]


def chunks(text):
    if len(wrap(text)) <= 2:
        return [text]
    # split at the punctuation nearest the middle, else at the middle word
    words = text.split()
    cands = [i for i, w in enumerate(words[:-1]) if w[-1] in ",:;"] or list(range(len(words) - 1))
    mid = len(text) / 2
    i = min(cands, key=lambda i: abs(len(" ".join(words[: i + 1])) - mid))
    return chunks(" ".join(words[: i + 1])) + chunks(" ".join(words[i + 1:]))


cues = []
for c in captions:
    parts = chunks(c["text"])
    total = sum(len(p) for p in parts)
    t0 = c["start"]
    for p in parts:
        d = (c["end"] - c["start"]) * len(p) / total
        cues.append(dict(start=round(t0, 3), end=round(t0 + d, 3), lines=balanced(p)))
        t0 += d
# hold each cue until just before the next (max 0.8 s), and at least 0.9 s on screen
for i, c in enumerate(cues):
    nxt = cues[i + 1]["start"] if i + 1 < len(cues) else TOTAL
    c["end"] = round(min(max(c["end"] + 0.8, c["start"] + 0.9), nxt - 0.05), 3)
    seg_at = max((s for s in segments if s["at"] <= c["start"] + 0.01), key=lambda s: s["at"])
    c["pos"] = seg_at["captionPos"]
    assert all(len(l) <= 42 for l in c["lines"]) and len(c["lines"]) <= 2, c

timeline = dict(fps=FPS, total=TOTAL, segments=segments, clicks=clicks, callouts=callouts, cues=cues,
                nameCard=name_card, scenes=[dict(name=n, at=round(a, 3)) for n, a in scene_marks])
(ROOT / "video/remotion/src/timeline.json").write_text(json.dumps(timeline, indent=1))


# ---- SRT --------------------------------------------------------------------
def ts(x):
    ms = int(round(x * 1000))
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


srt = "\n".join(f"{i + 1}\n{ts(c['start'])} --> {ts(c['end'])}\n" + "\n".join(c["lines"]) + "\n" for i, c in enumerate(cues))
(ROOT / "video/pitch/pitch.srt").write_text(srt)

# ---- VO track: each slice delayed to its place, mixed, 48 kHz mono ---------
inputs, filters = [], []
for i, v in enumerate(vo):
    inputs += ["-ss", str(v["src"]), "-t", str(v["dur"]), "-i", str(WORK / f"{v['vid']}.mp3")]
    ms = int(round(v["at"] * 1000))
    filters.append(f"[{i}:a]aresample=48000,afade=t=in:d=0.01,afade=t=out:st={max(0, v['dur'] - 0.03):.3f}:d=0.03,adelay={ms}|{ms}[a{i}]")
mix = "".join(f"[a{i}]" for i in range(len(vo))) + f"amix=inputs={len(vo)}:normalize=0,apad,atrim=0:{TOTAL}[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filters) + ";" + mix,
                "-map", "[out]", "-ac", "1", "-c:a", "pcm_s16le", str(WORK / "vo.wav")], check=True)
spoken = sum(v["dur"] for v in vo)
print(f"total {TOTAL:.2f}s  segments {len(segments)}  vo slices {len(vo)} ({spoken:.1f}s spoken)  cues {len(cues)}")
for n, a in scene_marks:
    print(f"  {n:13s} {int(a // 60)}:{a % 60:05.2f}")
# overlap check
vs = sorted(vo, key=lambda v: v["at"])
for x, y in zip(vs, vs[1:]):
    assert x["at"] + x["dur"] <= y["at"] + 0.001, (x, y)
