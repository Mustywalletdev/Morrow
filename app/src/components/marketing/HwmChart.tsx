"use client";
import { Area, AreaChart, CartesianGrid, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Illustrative path: profit, a save, a drawdown, recovery past the old high, another save.
const DATA = [
  { t: "Mon", pnl: 0, hwm: 0 },
  { t: "Tue", pnl: 420, hwm: 0 },
  { t: "Wed", pnl: 1033, hwm: 0 },
  { t: "Thu", pnl: 1033, hwm: 1033 },
  { t: "Fri", pnl: 610, hwm: 1033 },
  { t: "Sat", pnl: 880, hwm: 1033 },
  { t: "Sun", pnl: 1240, hwm: 1033 },
  { t: "Mon ", pnl: 1500, hwm: 1033 },
  { t: "Tue ", pnl: 1500, hwm: 1500 },
];

export default function HwmChart() {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={DATA} margin={{ top: 20, right: 12, bottom: 0, left: -16 }}>
        <defs>
          <linearGradient id="pnl" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#0b0b0c" stopOpacity={0.16} />
            <stop offset="1" stopColor="#0b0b0c" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="rgb(0 0 0 / 0.06)" />
        <XAxis dataKey="t" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "rgb(0 0 0 / 0.4)" }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "rgb(0 0 0 / 0.4)" }} tickFormatter={(v) => `$${v}`} />
        <Tooltip
          cursor={{ stroke: "rgb(0 0 0 / 0.2)" }}
          contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 10px 30px -10px rgb(0 0 0 / 0.3)", fontSize: 12 }}
          formatter={(v, n) => [`$${v}`, n === "pnl" ? "Realized PnL" : "High-water mark"]}
        />
        <Area type="monotone" dataKey="pnl" stroke="#0b0b0c" strokeWidth={2} fill="url(#pnl)" />
        <Line type="stepAfter" dataKey="hwm" stroke="#9aa82a" strokeWidth={2} strokeDasharray="5 5" dot={false} />
        <ReferenceDot x="Thu" y={1033} r={6} fill="#e2f163" stroke="#0b0b0c" strokeWidth={1.5} />
        <ReferenceDot x="Tue " y={1500} r={6} fill="#e2f163" stroke="#0b0b0c" strokeWidth={1.5} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
