/**
 * Renders the README figures to docs/assets: the high-water-mark chart (savings computed with the app's own
 * allocation maths, src/lib/allocation/math.ts) and the architecture diagram. Run: npx tsx scripts/docs-figures.ts
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { planAllocation } from "../src/lib/allocation/math";

// Playwright is preinstalled where the figures are made; it is not an app dependency.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { chromium } = createRequire(__filename)("playwright") as any;

const OUT = path.resolve(__dirname, "../../docs/assets");
const FONTS = path.resolve(__dirname, "../node_modules/@fontsource-variable");
const head = `<style>
@font-face{font-family:Outfit;src:url(file://${FONTS}/outfit/files/outfit-latin-wght-normal.woff2)}
@font-face{font-family:Inter;src:url(file://${FONTS}/inter/files/inter-latin-wght-normal.woff2)}
@font-face{font-family:Geist Mono;src:url(file://${FONTS}/geist-mono/files/geist-mono-latin-wght-normal.woff2)}
*{box-sizing:border-box}body{margin:0;font-family:Inter;color:#0b0b0c;background:#f5f5f3}
</style>`;

/* ---------- 1. High-water mark ---------- */
// Illustrative realized-PnL path (USD) after each closed trade. Splits 10% / 10% / 5%.
const PATH = [0, 1000, 1200, 400, 900, 1500, 1800, 1650, 2300];
const BPS = [1000, 1000, 500];
const usd = (n: bigint) => Number(n) / 1e6;
let hwm = 0n;
const pts = PATH.map((p, i) => {
  const pnl = BigInt(p) * 1_000_000n;
  const plan = planAllocation(pnl, hwm, BPS, 2n ** 64n - 1n);
  const saved = usd(plan.total);
  if (plan.total > 0n) hwm = pnl; // allocate raises the mark to the PnL it used
  return { i, pnl: p, hwm: usd(hwm), saved };
});
const totalSaved = pts.reduce((a, p) => a + p.saved, 0);

function hwmSvg() {
  const W = 1040, H = 470, L = 70, R = 70, T = 30, B = 50;
  const x = (i: number) => L + (i / (PATH.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / 2500) * (H - T - B);
  const grid = [0, 500, 1000, 1500, 2000, 2500]
    .map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#0b0b0c" stroke-opacity=".07"/><text x="${L - 12}" y="${y(v) + 4}" text-anchor="end" font-size="13" fill="#0b0b0c" fill-opacity=".45">$${v.toLocaleString()}</text>`)
    .join("");
  const xl = pts.map((p) => `<text x="${x(p.i)}" y="${H - 18}" text-anchor="middle" font-size="13" fill="#0b0b0c" fill-opacity=".45">${p.i === 0 ? "Join" : `Trade ${p.i}`}</text>`).join("");
  const pnlLine = pts.map((p, k) => `${k ? "L" : "M"}${x(p.i)} ${y(p.pnl)}`).join(" ");
  let step = `M${x(0)} ${y(0)}`;
  pts.slice(1).forEach((p) => (step += ` H${x(p.i)} V${y(p.hwm)}`));
  // One shaded band per run of trades that closed below the mark.
  const runs: (typeof pts)[] = [];
  pts.forEach((p, k) => {
    if (p.pnl >= p.hwm) return;
    if (k && pts[k - 1].pnl < pts[k - 1].hwm) runs[runs.length - 1].push(p);
    else runs.push([p]);
  });
  const shade = runs
    .map((r, n) => {
      const a = x(r[0].i) - 22, b = x(r[r.length - 1].i) + 22;
      return `<rect x="${a}" y="${T}" width="${b - a}" height="${H - T - B}" rx="10" fill="#0b0b0c" fill-opacity=".035"/>` +
        (n === 0 ? `<text x="${(a + b) / 2}" y="${T + 22}" text-anchor="middle" font-size="13" fill="#0b0b0c" fill-opacity=".55">Below the mark: nothing offered</text>` : "");
    })
    .join("");
  const saves = pts
    .filter((p) => p.saved > 0)
    .map(
      (p) => `<circle cx="${x(p.i)}" cy="${y(p.pnl)}" r="7" fill="#6b4fd8" stroke="#fff" stroke-width="2"/>
      <g transform="translate(${x(p.i)},${y(p.pnl) - 22})"><rect x="-44" y="-17" width="88" height="24" rx="12" fill="#0b0b0c"/><text y="0" text-anchor="middle" font-size="12.5" font-weight="600" fill="#e2f163">+$${p.saved.toFixed(0)} saved</text></g>`,
    )
    .join("");
  const nosave = pts.filter((p) => p.i > 0 && p.saved === 0).map((p) => `<circle cx="${x(p.i)}" cy="${y(p.pnl)}" r="5" fill="#fff" stroke="#6b4fd8" stroke-width="2"/>`).join("");
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter">${grid}${shade}
    <path d="${step}" fill="none" stroke="#c8643c" stroke-width="2" stroke-dasharray="6 5"/>
    <path d="${pnlLine}" fill="none" stroke="#6b4fd8" stroke-width="2.5" stroke-linejoin="round"/>${nosave}${saves}${xl}
    <text x="${x(PATH.length - 2)}" y="${y(pts[PATH.length - 2].hwm) - 12}" text-anchor="middle" font-size="13" font-weight="600" fill="#c8643c">High-water mark</text></svg>`;
}

const hwmHtml = `<!doctype html><html><head>${head}</head><body style="width:1200px;padding:40px">
<div style="background:#fff;border-radius:28px;padding:34px 40px;box-shadow:0 1px 0 rgba(0,0,0,.04),0 30px 60px -40px rgba(0,0,0,.35)">
  <div style="font:500 13px Geist Mono;letter-spacing:.16em;text-transform:uppercase;color:rgba(11,11,12,.45)">High-water mark</div>
  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px">
    <div style="font:500 40px/1.05 Outfit;letter-spacing:-.04em;max-width:640px">Only new profit is offered. <span style="color:rgba(11,11,12,.35)">Losses are won back first.</span></div>
    <div style="text-align:right"><div style="font:500 40px Outfit;letter-spacing:-.04em">$${totalSaved.toFixed(0)}</div><div style="font-size:13px;color:rgba(11,11,12,.5)">saved at 10% · 10% · 5%</div></div>
  </div>
  <div style="display:flex;gap:22px;margin:22px 0 6px;font-size:13px;color:rgba(11,11,12,.65)">
    <span><svg width="26" height="8"><line x1="0" x2="26" y1="4" y2="4" stroke="#6b4fd8" stroke-width="2.5"/></svg> Cumulative realized PnL</span>
    <span><svg width="26" height="8"><line x1="0" x2="26" y1="4" y2="4" stroke="#c8643c" stroke-width="2" stroke-dasharray="6 5"/></svg> High-water mark</span>
    <span><svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="#6b4fd8"/></svg> Save offered and confirmed</span>
  </div>
  ${hwmSvg()}
  <div style="font-size:12.5px;color:rgba(11,11,12,.45);margin-top:4px">Illustrative PnL path. Saved amounts computed with MORROW's allocation maths (app/src/lib/allocation/math.ts), the same rules the program enforces.</div>
</div></body></html>`;

/* ---------- 2. Architecture ---------- */
const box = (t: string, lines: string[], o: { dark?: boolean; accent?: string } = {}) => `
<div style="border-radius:22px;padding:18px 20px;${o.dark ? "background:#151518;color:#fff;border:1px solid rgba(255,255,255,.08)" : "background:#fff;border:1px solid rgba(0,0,0,.06)"}">
  <div style="display:flex;align-items:center;gap:8px;font:600 17px Outfit;letter-spacing:-.01em">${o.accent ? `<span style="width:9px;height:9px;border-radius:50%;background:${o.accent}"></span>` : ""}${t}</div>
  ${lines.map((l) => `<div style="font:12.5px/1.5 Geist Mono;margin-top:6px;opacity:.7">${l}</div>`).join("")}
</div>`;
const col = (title: string, sub: string, inner: string, bg: string, fg = "#0b0b0c") =>
  `<div style="flex:1;border-radius:30px;padding:22px;background:${bg};color:${fg};display:flex;flex-direction:column;gap:12px">
    <div><div style="font:500 12px Geist Mono;letter-spacing:.16em;text-transform:uppercase;opacity:.6">${sub}</div><div style="font:500 26px Outfit;letter-spacing:-.03em;margin-top:4px">${title}</div></div>${inner}</div>`;
const arrow = (label: string) =>
  `<div style="width:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:12px Geist Mono;color:rgba(11,11,12,.55);text-align:center">
    <svg width="80" height="14"><line x1="2" x2="70" y1="7" y2="7" stroke="#0b0b0c" stroke-width="1.5"/><path d="M68 2 L78 7 L68 12" fill="none" stroke="#0b0b0c" stroke-width="1.5"/></svg>${label}</div>`;
const archHtml = `<!doctype html><html><head>${head}</head><body style="width:1600px;padding:40px">
<div style="position:relative;border-radius:36px;overflow:hidden;padding:36px">
  <img src="file://${path.resolve(__dirname, "../public/brand/dawn-wide.webp")}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9">
  <div style="position:relative">
    <div style="color:#fff;font:500 13px Geist Mono;letter-spacing:.16em;text-transform:uppercase;opacity:.7">Architecture</div>
    <div style="color:#fff;font:500 44px Outfit;letter-spacing:-.04em;margin:6px 0 26px">From a closed trade to a funded vault, in one signature.</div>
    <div style="display:flex;align-items:stretch">
      ${col(
        "Browser app",
        "Next.js static export",
        box("Wallet", ["Wallet Standard (Phantom, Solflare…)", "or devnet test wallet"], { accent: "#e2f163" }) +
          box("Hooks", ["useMorrow · usePerps · useLive", "all state and actions; pages hold none"]) +
          box("PerpsVenue → VelocityVenue", ["positions, realized PnL, orders", "settle + withdraw instructions"]) +
          box("MorrowClient", ["Anchor IDL coder", "init_user · create_vault · set_splits", "allocate · deposit · withdraw"]) +
          box("One-tap builder", ["[compute budget, Pyth update?,", " Velocity withdraw, MORROW allocate]", "≤ 1232 bytes, all or nothing"], { accent: "#6b4fd8" }),
        "rgba(245,245,243,.94)",
      )}
      ${arrow("fetch")}
      ${col(
        "Cloudflare Worker",
        "Edge API + static assets",
        box("/api/markets · /api/candles", ["Coinbase spot + OHLC", "5 s edge cache"]) +
          box("/api/pyth/update", ["Pyth Pro (Lazer) signed update", "Solana format, key stays server-side"], { accent: "#c8643c" }) +
          box("/api/rpc (+ WebSocket)", ["Helius devnet relay", "method allowlist, 128 KB cap"]) +
          box("/api/health", ["which live sources are configured"]),
        "rgba(245,245,243,.94)",
      )}
      ${arrow("JSON-RPC")}
      ${col(
        "Solana devnet",
        "Programs and accounts",
        box("Velocity perps", ["vELoC1…ZD1P", "postPythLazerOracleUpdate", "placeAndTake · settle · withdraw"], { dark: true, accent: "#3ddc84" }) +
          box("MORROW program (Anchor 0.31)", ["3UHkaf…VGv", "reads realized PnL from the owner's", "Velocity account; raises the mark"], { dark: true, accent: "#e2f163" }) +
          box("Accounts", ["UserConfig PDA  [user, owner]", "Vault PDA      [vault, owner, id]", "Vault tokens   [vault_token, vault]"], { dark: true }),
        "rgba(11,11,12,.88)",
        "#fff",
      )}
    </div>
  </div>
</div></body></html>`;

(async () => {
  const b = await chromium.launch();
  for (const [name, html, w] of [["hwm", hwmHtml, 1200], ["architecture", archHtml, 1600]] as const) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 });
    const f = `${OUT}/.${name}.html`;
    fs.writeFileSync(f, html);
    await p.goto(`file://${f}`, { waitUntil: "load" });
    await p.waitForTimeout(400);
    await p.locator("body > div").screenshot({ path: `${OUT}/${name}.png` });
    fs.unlinkSync(f);
    console.log("wrote", `${OUT}/${name}.png`);
  }
  console.log(pts.map((p) => `${p.i}:${p.pnl}/${p.hwm}/${p.saved}`).join(" "), "total", totalSaved);
  await b.close();
})();
