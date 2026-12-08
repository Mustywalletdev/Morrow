/**
 * Brand artwork: nine grainy gradient strips in /public/brand (480×2400, plus a `-wide` 1600×1000 version of each
 * for full-bleed backgrounds). MORROW means "tomorrow", so the hero uses dawn: night to violet to first light.
 */
export const STRIPS = ["dawn", "sunrise", "tide", "violet", "ember", "grove", "bloom", "roast", "moss"] as const;
export type Strip = (typeof STRIPS)[number];

export const strip = (s: Strip) => `/brand/${s}.webp`;
export const wide = (s: Strip) => `/brand/${s}-wide.webp`;

/** Each vault purpose gets its own colour of tomorrow. */
export const PURPOSE_STRIP: Record<string, Strip> = {
  child: "sunrise",
  home: "ember",
  retirement: "tide",
  giving: "bloom",
  savings: "violet",
  other: "dawn",
};

/** A stable strip for anything with an address, so a vault keeps its colour everywhere. */
export function stripFor(key: string, purpose?: string): Strip {
  if (purpose && PURPOSE_STRIP[purpose]) return PURPOSE_STRIP[purpose];
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return STRIPS[h % STRIPS.length];
}
