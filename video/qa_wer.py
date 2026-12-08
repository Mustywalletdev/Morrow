"""Whisper WER of a finished video against its caption script.

usage: python3 video/qa_wer.py <video.mp4> <captions.srt>
Both texts are lower-cased, stripped of punctuation, and digits/symbols are written out the
same way on both sides, so "$883" and "883 dollars" compare equal.
"""
import re, subprocess, sys
import jiwer, numpy as np
from faster_whisper import WhisperModel

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def words(n: int) -> str:
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000:
        return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " and " + words(n % 100))
    if 2000 <= n < 2100 and n % 100:  # years read as "twenty forty-two"
        return "twenty " + words(n % 100)
    return words(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + words(n % 1000))


def idents(s: str) -> str:
    # code identifiers are read as words: buildAllocationTx -> build allocation tx, read_settled_perp_pnl ->
    # read settled perp pnl. Only tokens that start lower-case or hold "_"; names like TypeScript stay whole.
    def split(m):
        return re.sub(r"([a-z])([A-Z])", r"\1 \2", m.group()).replace("_", " ")
    return re.sub(r"\b(?:[a-z]+[A-Z]\w*|\w+_\w+)", split, s)


def norm(s: str) -> str:
    s = s.lower().replace("’", "'").replace("-", " ")
    s = re.sub(r"(\d),(\d)", r"\1\2", s)
    s = re.sub(r"\$(\d+)(?:\.\d+)?", r"\1 dollars", s)
    s = re.sub(r"(\d+)\s*%", r"\1 percent", s)
    s = re.sub(r"\d+", lambda m: words(int(m.group())), s)
    s = re.sub(r"[^a-z ]+", " ", s.replace("'", ""))  # apostrophes dropped, as in standard WER normalization
    s = re.sub(r"\s+", " ", s).strip()
    # letters spoken one by one are one token: "a m m" -> "amm", "t x" -> "tx"
    return re.sub(r"\b[a-z](?: [a-z]\b)+", lambda m: m.group().replace(" ", ""), s)


video, srt = sys.argv[1], sys.argv[2]
ref_text = " ".join(l for l in open(srt).read().splitlines() if l and not l.isdigit() and "-->" not in l)
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
model = WhisperModel("small.en", device="cpu", compute_type="int8")
segs, _ = model.transcribe(np.frombuffer(pcm, np.float32), language="en", initial_prompt="MORROW, Velocity, Pyth, Solana, devnet, Mustywalletdev, LiteSVM, ed25519")
hyp_text = " ".join(s.text for s in segs)
ref, hyp = norm(idents(ref_text)), norm(idents(hyp_text))
out = jiwer.process_words(ref, hyp)
print(f"WER {out.wer * 100:.2f}%  ({out.substitutions} sub, {out.deletions} del, {out.insertions} ins, {len(ref.split())} words)")
for a in out.alignments[0]:
    if a.type != "equal":
        r = " ".join(ref.split()[a.ref_start_idx:a.ref_end_idx])
        h = " ".join(hyp.split()[a.hyp_start_idx:a.hyp_end_idx])
        print(f"  {a.type}: ref '{r}' -> hyp '{h}'")
