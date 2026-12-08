import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import timeline from "./timeline.json";

const W = 1920;
const H = 1080;
const INK = "#0b0b0c";
const LIME = "#e2f163";
const ZOOM_EASE_S = 0.35;

type Zoom = { t0: number; t1: number; cx: number; cy: number; s: number };
type Segment = { clip: string; src: number; dur: number; at: number; zooms: Zoom[] };
type Click = { t: number; x: number; y: number; seg: number; label: string };
type Cue = { start: number; end: number; lines: string[]; pos: string };
type Callout = { at: number; dur: number; text: string };

const fontFaces = `
@font-face { font-family: "Outfit"; src: url("${staticFile("fonts/outfit-latin-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; }
@font-face { font-family: "Inter"; src: url("${staticFile("fonts/inter-latin-wght-normal.woff2")}") format("woff2"); font-weight: 100 900; }
`;

const ease = Easing.bezier(0.33, 0, 0.2, 1);

/** Zoom state at timeline time t (seconds): scale and focal point. */
function zoomAt(zooms: Zoom[], t: number) {
  for (const z of zooms) {
    if (t < z.t0 || t > z.t1) continue;
    const pIn = interpolate(t, [z.t0, z.t0 + ZOOM_EASE_S], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
    const pOut = interpolate(t, [z.t1 - ZOOM_EASE_S, z.t1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
    const p = Math.min(pIn, pOut);
    return { s: 1 + (z.s - 1) * p, cx: z.cx, cy: z.cy };
  }
  return { s: 1, cx: W / 2, cy: H / 2 };
}

/** Top-left of the visible window for scale s around (cx, cy), kept inside the frame. */
function windowOrigin(s: number, cx: number, cy: number) {
  const vw = W / s;
  const vh = H / s;
  const left = Math.min(Math.max(cx - vw / 2, 0), W - vw);
  const top = Math.min(Math.max(cy - vh / 2, 0), H - vh);
  return { left, top };
}

const ClickMarks: React.FC<{ clicks: Click[]; t: number }> = ({ clicks, t }) => (
  <>
    {clicks.map((c, i) => {
      const dt = t - c.t;
      if (dt < -0.6 || dt > 0.7) return null;
      // highlight: a soft lime halo that settles on the cursor before the click
      const halo = interpolate(dt, [-0.6, -0.3, 0.3, 0.7], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      // ripple: one ring expanding from the click point
      const r = interpolate(dt, [0, 0.55], [10, 46], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });
      const ro = dt < 0 ? 0 : interpolate(dt, [0, 0.55], [0.9, 0], { extrapolateRight: "clamp" });
      return (
        <React.Fragment key={i}>
          <div
            style={{
              position: "absolute",
              left: c.x - 28,
              top: c.y - 28,
              width: 56,
              height: 56,
              borderRadius: 999,
              background: "radial-gradient(circle, rgba(226,241,99,0.45) 0%, rgba(226,241,99,0.18) 55%, rgba(226,241,99,0) 72%)",
              opacity: halo,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: c.x - r,
              top: c.y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: 999,
              border: `3px solid ${LIME}`,
              opacity: ro,
              boxShadow: "0 0 0 1px rgba(11,11,12,0.35)",
            }}
          />
        </React.Fragment>
      );
    })}
  </>
);

const Footage: React.FC<{ seg: Segment; index: number; clicks: Click[] }> = ({ seg, index, clicks }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = seg.at + frame / fps;
  const { s, cx, cy } = zoomAt(seg.zooms, t);
  const { left, top } = windowOrigin(s, cx, cy);
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: INK }}>
      <AbsoluteFill style={{ transformOrigin: "0 0", transform: `translate(${-left * s}px, ${-top * s}px) scale(${s})` }}>
        <OffthreadVideo src={staticFile(`clips/${seg.clip}.mp4`)} trimBefore={Math.round(seg.src * fps)} muted style={{ width: W, height: H }} />
        <ClickMarks clicks={clicks.filter((c) => c.seg === index)} t={t} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Captions: React.FC<{ cues: Cue[]; segs: (Segment & { captionPos: string })[] }> = ({ cues, segs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cue = cues.find((c) => t >= c.start && t < c.end);
  if (!cue) return null;
  // placement follows the footage on screen now, so a caption never covers the action
  const seg = [...segs].reverse().find((s) => t >= s.at);
  const top = (seg?.captionPos ?? cue.pos) === "top";
  // keep the text inside the top or bottom 15% band of the frame
  return (
    <AbsoluteFill style={{ justifyContent: top ? "flex-start" : "flex-end", alignItems: "center", pointerEvents: "none" }}>
      <div
        style={{
          margin: top ? "86px 0 0" : "0 0 30px",
          maxWidth: 1240,
          padding: "12px 30px 14px",
          borderRadius: 14,
          background: "rgba(11,11,12,0.78)",
          color: "#f5f5f3",
          fontFamily: "Inter, sans-serif",
          fontWeight: 500,
          fontSize: 36,
          lineHeight: 1.3,
          letterSpacing: "-0.005em",
          textAlign: "center",
        }}
      >
        {cue.lines.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const CalloutPill: React.FC<{ c: Callout }> = ({ c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const o = interpolate(t, [0, 0.25, c.dur - 0.25, c.dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const y = interpolate(t, [0, 0.3], [10, 0], { extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill style={{ alignItems: "flex-end", justifyContent: "flex-start", pointerEvents: "none" }}>
      <div
        style={{
          margin: "96px 64px 0 0",
          opacity: o,
          transform: `translateY(${y}px)`,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "14px 24px",
          borderRadius: 999,
          background: INK,
          color: "#fff",
          fontFamily: "Inter, sans-serif",
          fontWeight: 600,
          fontSize: 30,
          boxShadow: "0 12px 40px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.12)",
        }}
      >
        <span style={{ width: 12, height: 12, borderRadius: 99, background: LIME }} />
        {c.text}
      </div>
    </AbsoluteFill>
  );
};

const NameCard: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const o = interpolate(t, [0, 0.3], [0, 1], { extrapolateRight: "clamp" });
  const lift = interpolate(t, [0, 0.5], [16, 0], { extrapolateRight: "clamp", easing: ease });
  const drift = interpolate(t, [0, dur], [1.04, 1.0]);
  return (
    <AbsoluteFill style={{ backgroundColor: INK, opacity: o }}>
      <Img src={staticFile("dawn-wide.webp")} style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", transform: `scale(${drift})` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(11,11,12,0.15), rgba(11,11,12,0.45))" }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `translateY(${lift}px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Img src={staticFile("icon.svg")} style={{ width: 120, height: 120 }} />
          <div style={{ fontFamily: "Outfit, sans-serif", fontWeight: 600, fontSize: 150, letterSpacing: "-0.04em", color: "#fff" }}>morrow</div>
        </div>
        <div style={{ marginTop: 22, fontFamily: "Inter, sans-serif", fontWeight: 500, fontSize: 38, color: "rgba(255,255,255,0.9)" }}>
          Save from the wins, not the paycheck.
        </div>
        <div style={{ marginTop: 18, fontFamily: "Inter, sans-serif", fontSize: 28, color: "rgba(255,255,255,0.7)" }}>morrow.morrow-app.workers.dev</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Pitch: React.FC = () => {
  const { fps } = useVideoConfig();
  const f = (s: number) => Math.round(s * fps);
  const segs = timeline.segments as Segment[];
  return (
    <AbsoluteFill style={{ backgroundColor: INK }}>
      <style>{fontFaces}</style>
      {segs.map((s, i) => {
        const from = f(s.at);
        const next = i + 1 < segs.length ? f(segs[i + 1].at) : f(s.at + s.dur);
        return (
          <Sequence key={i} from={from} durationInFrames={next - from} premountFor={fps}>
            <Footage seg={s} index={i} clicks={timeline.clicks as Click[]} />
          </Sequence>
        );
      })}
      {(timeline.callouts as Callout[]).map((c, i) => (
        <Sequence key={`c${i}`} from={f(c.at)} durationInFrames={f(c.dur)}>
          <CalloutPill c={c} />
        </Sequence>
      ))}
      <Captions cues={timeline.cues as Cue[]} segs={timeline.segments as (Segment & { captionPos: string })[]} />
      <Sequence from={f(timeline.nameCard.at)} durationInFrames={f(timeline.nameCard.dur)}>
        <NameCard dur={timeline.nameCard.dur} />
      </Sequence>
    </AbsoluteFill>
  );
};
