"""Technical walkthrough edit: straight cuts of the code-server take, VO after each selection lands.

Reads video/technical/raw/take.{webm,json} (recorded by Playwright driving code-server) and the
ElevenLabs VO in video/technical/work/, writes work/cut.mp4 (captions burned in with ffmpeg's
subtitles filter), work/vo.wav and technical.srt. Run from the repo root.
"""
import json, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TECH = ROOT / "video/technical"
WORK = TECH / "work"
RAW = TECH / "raw"
TEMPO = 1.05  # the voice reads at ~143 wpm; 1.05 brings it to ~150 and the cut under 3:00

marks = json.load(open(RAW / "take.json"))
beats = {b["id"]: b for b in json.load(open(WORK / "beats.json"))}
dur = {k: float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(WORK / f"{k}.mp3")],
                              capture_output=True, text=True).stdout) / TEMPO for k in beats}
say = {m["id"]: m["t"] for m in marks if m["type"] == "say"}
typed = {}  # beat id -> time its quick-open query finished typing
pending = None
for m in marks:
    if m["type"] == "typed":
        pending = m["t"]
    if m["type"] == "say" and pending is not None:
        typed[m["id"]] = pending
        pending = None
runs = {m["cmd"]: m["t"] for m in marks if m["type"] == "run"}
nav = [m for m in marks if m["type"] == "nav"]

segments, vo, caps, scenes = [], [], [], []
T = 0.0


def seg(a, b, cap_pos="bottom"):
    global T
    segments.append(dict(a=round(a, 3), b=round(b, 3), at=round(T, 3), pos=cap_pos))
    T += b - a
    return segments[-1]


def place(bid, at):
    vo.append(dict(id=bid, at=round(at, 3), dur=round(dur[bid], 3)))
    caps.append(dict(start=at, end=at + dur[bid], text=beats[bid]["cap"]))
    return at + dur[bid]


def scene(name):
    scenes.append((name, T))


# ---- Explorer: continuous; the folders open while the VO runs
scene("Explorer")
s = seg(say["b01"] - 0.3, say["b01"] + 2.7)
place("b01", s["at"] + 0.3)
# straight cut to the tree once program/ and app/ are both open (the clicks take ~13 s in the take)
TREE_OPEN = say["b02"] - 0.5
s = seg(TREE_OPEN, TREE_OPEN + 0.2 + dur["b02"] + 0.5)
place("b02", s["at"] + 0.2)


def code_beat(bid, palette=True):
    # quick open with the query typed, then a straight cut to the selection landing
    if palette:
        seg(typed[bid] - 0.4, typed[bid] + 0.1)
    s = seg(say[bid] - 0.6, say[bid] + 0.1 + dur[bid] + 0.3)
    place(bid, s["at"] + 0.6 + 0.1)


scene("Main flow")
for b in ["b04", "b05", "b06", "b07"]:
    code_beat(b)
scene("Decisions")
for b in ["b08", "b09", "b10", "b11", "b12", "b13", "b14"]:
    code_beat(b, palette=b != "b09")  # b09 stays in the file b08 opened
scene("Hardest problem")
for b in ["b15", "b16", "b17", "b18"]:
    code_beat(b)

# ---- Tests: real terminal; the wait for the program suite is cut
scene("Tests")
s = seg(say["b19"] - 0.6, runs["program"] + 1.2, "top")
place("b19", s["at"] + 0.6)
s = seg(say["b20"] - 0.6, 0, "top")
t = place("b20", s["at"] + 0.4)
t = place("b21", max(t + 0.4, s["at"] + (runs["app"] - s["a"]) - 1.2))
s["b"] = round(max(runs["app"] + 3.2, s["a"] + (t + 0.8 - s["at"])), 3)
T = s["at"] + (s["b"] - s["a"])

scene("What's next")
code_beat("b22")
segments[-1]["b"] = round(segments[-1]["b"] + 0.5, 3)
T += 0.5
TOTAL = round(T, 3)

# ---- captions (max 2 lines x 42 chars)
def wrap(text, width=42):
    lines, cur = [], ""
    for w in text.split():
        if cur and len(cur) + 1 + len(w) > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    return lines + [cur]


def balanced(text):
    lines = wrap(text)
    if len(lines) != 2:
        return lines
    words, best = text.split(), None
    for k in range(1, len(words)):
        a, b = " ".join(words[:k]), " ".join(words[k:])
        if len(a) <= 42 and len(b) <= 42 and (best is None or abs(len(a) - len(b)) < best[0]):
            best = (abs(len(a) - len(b)), [a, b])
    return best[1]


def chunks(text):
    if len(wrap(text)) <= 2:
        return [text]
    words = text.split()
    cands = [i for i, w in enumerate(words[:-1]) if w[-1] in ".,:;"] or list(range(len(words) - 1))
    i = min(cands, key=lambda i: abs(len(" ".join(words[: i + 1])) - len(text) / 2))
    return chunks(" ".join(words[: i + 1])) + chunks(" ".join(words[i + 1:]))


cues = []
for c in caps:
    parts = chunks(c["text"])
    total = sum(len(p) for p in parts)
    t0 = c["start"]
    for p in parts:
        d = (c["end"] - c["start"]) * len(p) / total
        cues.append(dict(start=t0, end=t0 + d, lines=balanced(p)))
        t0 += d
for i, c in enumerate(cues):
    nxt = cues[i + 1]["start"] if i + 1 < len(cues) else TOTAL
    c["end"] = min(max(c["end"] + 0.6, c["start"] + 0.9), nxt - 0.05)
    c["pos"] = max((s for s in segments if s["at"] <= c["start"] + 0.01), key=lambda s: s["at"])["pos"]
    assert len(c["lines"]) <= 2 and all(len(l) <= 42 for l in c["lines"]), c


def ts(x, sep=","):
    ms = int(round(x * 1000))
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}{sep}{ms % 1000:03}"


(TECH / "technical.srt").write_text("\n".join(f"{i + 1}\n{ts(c['start'])} --> {ts(c['end'])}\n" + "\n".join(c["lines"]) + "\n" for i, c in enumerate(cues)))

# ASS so top/bottom placement can change per cue; sizes are pixels at 1920x1080
ass = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 2", "",
       "[V4+ Styles]",
       "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       "Style: Bottom,Inter,36,&H00F3F5F5,&H00F3F5F5,&H330C0B0B,&H330C0B0B,0,0,0,0,100,100,0,0,4,14,0,2,120,120,40,1",
       "Style: Top,Inter,36,&H00F3F5F5,&H00F3F5F5,&H330C0B0B,&H330C0B0B,0,0,0,0,100,100,0,0,4,14,0,8,120,120,48,1", "",
       "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
for c in cues:
    style = "Top" if c["pos"] == "top" else "Bottom"
    text = "\\N".join(c["lines"])
    ass.append(f"Dialogue: 0,{ts(c['start'], '.')[1:-1]},{ts(c['end'], '.')[1:-1]},{style},,0,0,0,,{text}")
(WORK / "captions.ass").write_text("\n".join(ass) + "\n")

import os
if os.environ.get("DRY"):
    print(f"total {TOTAL:.2f}s"); raise SystemExit
# ---- video: each segment cut on its own (low memory), joined with straight cuts, captions burned in
segdir = WORK / "segs"
segdir.mkdir(exist_ok=True)
lst = []
for i, s in enumerate(segments):
    f = segdir / f"s{i:02}.mp4"
    n = round((s["b"] - s["a"]) * 30)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["a"]), "-i", str(RAW / "take.webm"), "-vf", "fps=30", "-frames:v", str(n),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "6", "-pix_fmt", "yuv420p", "-an", str(f)], check=True)
    lst.append(f"file '{f}'")
(segdir / "list.txt").write_text("\n".join(lst) + "\n")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(segdir / "list.txt"),
                "-vf", f"subtitles={WORK / 'captions.ass'}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "6", "-pix_fmt", "yuv420p", "-r", "30",
                str(WORK / "cut.mp4")], check=True)

# ---- VO track
ins, fl = [], []
for i, v in enumerate(vo):
    ins += ["-i", str(WORK / f"{v['id']}.mp3")]
    ms = int(round(v["at"] * 1000))
    fl.append(f"[{i}:a]aresample=48000,atempo={TEMPO},adelay={ms}|{ms}[a{i}]")
mix = "".join(f"[a{i}]" for i in range(len(vo))) + f"amix=inputs={len(vo)}:normalize=0,apad,atrim=0:{TOTAL}[out]"
subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", ";".join(fl) + ";" + mix, "-map", "[out]", "-ac", "1",
                "-c:a", "pcm_s16le", str(WORK / "vo.wav")], check=True)
vs = sorted(vo, key=lambda v: v["at"])
for x, y in zip(vs, vs[1:]):
    assert x["at"] + x["dur"] <= y["at"] + 0.001, (x, y)

json.dump(dict(total=TOTAL, segments=segments, vo=vo, scenes=scenes, cues=cues), open(WORK / "timeline.json", "w"), indent=1)
print(f"total {TOTAL:.2f}s  segments {len(segments)}  cues {len(cues)}")
for n, a in scenes:
    print(f"  {n:16s} {int(a // 60)}:{a % 60:05.2f}")
