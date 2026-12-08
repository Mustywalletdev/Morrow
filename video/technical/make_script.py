"""Writes video/technical/script.md (timecode | voiceover | file:lines) from work/timeline.json."""
import json
from pathlib import Path

TECH = Path(__file__).resolve().parent
tl = json.load(open(TECH / "work/timeline.json"))
beats = {b["id"]: b for b in json.load(open(TECH / "work/beats.json"))}
# what is on screen for each beat: the file and the selected lines (as recorded by rec.js)
SHOWN = {
    "b01": "Explorer: repository root",
    "b02": "Explorer: `program/programs/morrow/src/`, `app/` open",
    "b04": "`app/src/hooks/useMorrow.ts:117-124`",
    "b05": "`app/src/lib/allocation/buildAllocationTx.ts:69-71`",
    "b06": "`app/src/lib/perps/velocity.ts:263-276`",
    "b07": "`program/programs/morrow/src/instructions/allocate.rs:47-53`",
    "b08": "`program/programs/morrow/src/velocity.rs:28-45`",
    "b09": "`program/programs/morrow/src/velocity.rs:46-65`",
    "b10": "`program/programs/morrow/src/instructions/allocate.rs:87-99`",
    "b11": "`app/src/lib/allocation/buildAllocationTx.ts:71`",
    "b12": "`program/programs/morrow/src/math.rs:24-49`",
    "b13": "`program/programs/morrow/src/instructions/allocate.rs:121-127`",
    "b14": "`app/src/lib/allocation/math.ts:24-36`",
    "b15": "`app/src/lib/perps/velocity.ts:42-47`",
    "b16": "`app/worker/api.ts:104-123`",
    "b17": "`app/src/lib/perps/velocity.ts:75-81`",
    "b18": "`app/src/lib/allocation/buildAllocationTx.ts:72-92`",
    "b19": "Terminal: `cd program && npm test`",
    "b20": "Terminal: LiteSVM suite output, `30 passing`",
    "b21": "Terminal: `cd ../app && npm test`, `Tests 14 passed (14)`",
    "b22": "`app/src/lib/perps/types.ts:31-52`",
}
tc = lambda x: f"{int(x // 60)}:{x % 60:04.1f}"
scenes = tl["scenes"] + [["end", tl["total"]]]
out = ["# MORROW technical walkthrough · script", "",
       f"Runtime {tc(tl['total'])}. Voice: ElevenLabs Eric (eleven_v4, no audio tags), played at 1.05x. "
       "Only code-server and its terminal are shown; no file was edited. Captions use real spelling; the TTS text spells "
       "function names out (\"read settled perp P N L\", \"Lite S V M\").", ""]
for (name, a), (_, b) in zip(scenes, scenes[1:]):
    out += [f"## {name} ({tc(a)}–{tc(b)})", "", "| Timecode | Voiceover | File:lines on screen |", "|---|---|---|"]
    for v in tl["vo"]:
        if a <= v["at"] < b:
            out.append(f"| {tc(v['at'])} | {beats[v['id']]['cap']} | {SHOWN[v['id']]} |")
    out.append("")
(TECH / "script.md").write_text("\n".join(out))
print("wrote", TECH / "script.md")
