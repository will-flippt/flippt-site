"use client";

import { useState } from "react";
import type { Point, SeriesKey, Show } from "@/lib/s3";

export const SERIES: Record<SeriesKey, { label: string; color: string }> = {
  face: { label: "Face value", color: "#2ef2ff" },
  stubhub: { label: "StubHub", color: "#ff2e97" },
  tm_resale: { label: "Ticketmaster resale", color: "#ffb347" },
  seatgeek: { label: "SeatGeek", color: "#a78bfa" },
};
const KEYS = Object.keys(SERIES) as SeriesKey[];
const ms = (p: Point) => new Date(p[0]).getTime();
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;
const when = (t: number) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function niceTop(max: number) {
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500].find((s) => max / s <= 4) ?? 5000;
  return { step, top: Math.ceil((max * 1.05) / step) * step };
}

function scales(show: Show, keys: SeriesKey[], w: number, h: number, pad: { l: number; r: number; t: number; b: number }) {
  const pts = keys.flatMap((k) => show.series[k] ?? []);
  const t0 = Math.min(...pts.map(ms)), t1 = Math.max(...pts.map(ms));
  const { step, top } = niceTop(Math.max(...pts.map((p) => p[1])));
  // all readings at one moment: put them in the middle
  const x = (t: number) => (t1 === t0 ? (pad.l + w - pad.r) / 2 : pad.l + ((t - t0) / (t1 - t0)) * (w - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / top) * (h - pad.t - pad.b);
  return { x, y, t0, t1, step, top };
}

export function Spark({ show }: { show: Show }) {
  const keys = (["face", "stubhub", "tm_resale"] as SeriesKey[]).filter((k) => show.series[k]?.length);
  if (!keys.length) return <div className="spark-empty">No prices yet</div>;
  const w = 150, h = 48;
  const { x, y } = scales(show, keys, w, h, { l: 6, r: 6, t: 6, b: 6 });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Price history">
      {keys.map((k) => {
        const ps = show.series[k]!, last = ps[ps.length - 1];
        return (
          <g key={k}>
            <polyline fill="none" stroke={SERIES[k].color} strokeWidth={2} className="glow" style={{ color: SERIES[k].color }} points={ps.map((p) => `${x(ms(p))},${y(p[1])}`).join(" ")} />
            <circle cx={x(ms(last))} cy={y(last[1])} r={4} fill={SERIES[k].color} stroke="var(--bg)" strokeWidth={2} />
          </g>
        );
      })}
    </svg>
  );
}

export function PriceChart({ show }: { show: Show }) {
  const [hover, setHover] = useState<number | null>(null);
  const keys = KEYS.filter((k) => show.series[k]?.length);
  if (!keys.length) return <p className="muted">No prices yet. They&apos;ll appear here after our first check.</p>;

  const w = 640, h = 240, pad = { l: 72, r: 16, t: 12, b: 28 };
  const { x, y, t0, t1, step, top } = scales(show, keys, w, h, pad);
  const times = [...new Set(keys.flatMap((k) => show.series[k]!.map(ms)))].sort((a, b) => a - b);
  const at = (k: SeriesKey, t: number) => show.series[k]!.find((p) => ms(p) === t)?.[1];
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * w;
    setHover(times.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };
  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const ticks = t1 - t0 < 36e5 * 20 ? [t0] : day(t0) === day(t1) ? [t0] : [t0, t1];

  return (
    <div className="chart">
      <div className="legend">
        {keys.map((k) => <span key={k}><i style={{ background: SERIES[k].color }} />{SERIES[k].label}</span>)}
      </div>
      <div className="plot">
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}
             role="img" aria-label={`Price history for ${show.artist}`} style={{ touchAction: "pan-y" }}>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="tick">{money(v)}</text>
            </g>
          ))}
          {ticks.map((t) => (
            <text key={t} x={x(t)} y={h - 8} textAnchor={ticks.length === 1 ? "middle" : t === t0 ? "start" : "end"} className="tick">{day(t)}</text>
          ))}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={h - pad.b} stroke="var(--muted)" />}
          {keys.map((k) => (
            <g key={k}>
              <polyline fill="none" stroke={SERIES[k].color} strokeWidth={2} className="glow" style={{ color: SERIES[k].color }} points={show.series[k]!.map((p) => `${x(ms(p))},${y(p[1])}`).join(" ")} />
              {show.series[k]!.map((p) => (
                <circle key={p[0]} cx={x(ms(p))} cy={y(p[1])} r={4.5} fill={SERIES[k].color} stroke="var(--bg)" strokeWidth={2} />
              ))}
            </g>
          ))}
        </svg>
        {hover != null && (
          <div className="tip" style={x(hover) > w / 2 ? { right: `${100 - (x(hover) / w) * 100 + 2}%` } : { left: `${(x(hover) / w) * 100 + 2}%` }}>
            <div className="muted">{when(hover)}</div>
            {keys.map((k) => {
              const v = at(k, hover);
              return v == null ? null : <div key={k}><i style={{ background: SERIES[k].color }} />{SERIES[k].label} <b>{money(v)}</b></div>;
            })}
          </div>
        )}
      </div>
      <details>
        <summary>All readings ({times.length})</summary>
        <div className="scroll">
          <table>
            <thead><tr><th>Checked</th>{keys.map((k) => <th key={k}>{SERIES[k].label}</th>)}</tr></thead>
            <tbody>
              {[...times].reverse().map((t) => (
                <tr key={t}><td>{when(t)}</td>{keys.map((k) => { const v = at(k, t); return <td key={k}>{v == null ? "–" : money(v)}</td>; })}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
