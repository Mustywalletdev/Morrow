"""Writes video/pitch/script.md (timecode | voiceover | on screen) from video/remotion/src/timeline.json."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
tl = json.load(open(ROOT / "video/remotion/src/timeline.json"))


def shown(clip, src):
    if clip == "s1-intro":
        return 'Live landing page: hero "Turn winning trades into tomorrow." on the dawn artwork, then the product preview'
    if clip == "s4-why":
        return ('Live devnet app: overview, on-chain "Across MORROW" stats and recent activity' if src < 10
                else 'Live devnet app: SOL-PERP trade page, "Pyth live" badge, live candles, "Each order posts a fresh signed Pyth price on-chain first"')
    if clip == "s2-hook":
        return ("Live landing page: nine purpose pillars (brand artwork) opening one by one" if src < 16
                else 'Live landing page: high-water-mark chart "Only new profit ever counts."')
    if clip == "s6-vision":
        return ('Live landing page: hero, then "Not a mockup. Real accounts, right now." live stats' if src < 7 else
                'Live landing page: CTA "Make your next win last longer than the trade." on the dawn artwork' if src < 14 else
                'Live landing page: hero "Turn winning trades into tomorrow."')
    return {
        "aha1-activate": "Devnet app: \"Let's get you set up\", click Activate, confirmed",
        "aha2-vault": "Devnet app: New vault, \"Maya's Future\", Child, Time-locked, 2042, Create vault, confirmed",
        "aha3-splits": "Devnet app: Splits, 10% to Maya's Future, Save splits, confirmed",
        "aha4-trade": "Local fork (real Velocity program): 400 SOL long, price +4%, Close, \"Save $220.81?\", Confirm, saved",
        "aha5-vault": "Local fork: Vaults ($88.32 / $88.32 / $44.16), then the Maya's Future vault page",
        "s5-team": "GitHub repository Mustywalletdev/Morrow and its README",
    }[clip]


tc = lambda x: f"{int(x // 60)}:{x % 60:04.1f}"
segs = tl["segments"]
seg_at = lambda t: max((s for s in segs if s["at"] <= t + 0.01), key=lambda s: s["at"])
out = ["# MORROW pitch · script", "",
       f"Runtime {tc(tl['total'])} (limit 3:00; ends more than 3 s under). Voice: ElevenLabs Eric, eleven_v4. Captions use real "
       "spelling; the TTS text uses phonetic spelling (Morrow, Pith, dev net, twenty forty-two, Musty Wallet Dev).", ""]
scenes = tl["scenes"] + [dict(name="end", at=tl["total"])]
for a, b in zip(scenes, scenes[1:]):
    out += [f"## {a['name']} ({tc(a['at'])}–{tc(b['at'])})", "", "| Timecode | Voiceover | On screen |", "|---|---|---|"]
    for c in tl["cues"]:
        if a["at"] <= c["start"] < b["at"]:
            s = seg_at(c["start"])
            src = s["src"] + c["start"] - s["at"]
            out.append(f"| {tc(c['start'])} | {' '.join(c['lines'])} | {shown(s['clip'], src)} (`{s['clip']}` @ {src:.1f} s) |")
    out.append("")
out += [f"## Name card ({tc(tl['nameCard']['at'])}–{tc(tl['total'])})", "",
        'Wordmark, "Save from the wins, not the paycheck." and morrow.morrow-app.workers.dev on the dawn artwork (1.4 s).', "",
        "## Callouts (6 words or fewer)", "", *[f"- {tc(c['at'])}: {c['text']}" for c in tl["callouts"]], ""]
(ROOT / "video/pitch/script.md").write_text("\n".join(out))
print("wrote video/pitch/script.md")
