"use client";

import { useState } from "react";
import type { Usage } from "@/lib/s3";

const DAY = 864e5;
const n = (x: number) => Math.round(x).toLocaleString();
/** Short numbers for axes and line labels, so they fit on a phone: 3,530 -> 3.5k, 100,000 -> 100k. */
const k = (x: number) => (Math.abs(x) < 1000 ? `${Math.round(x)}` : `${+(x / 1000).toFixed(x < 10000 ? 1 : 0)}k`);
const ms = (d: string) => new Date(`${d}T00:00:00Z`).getTime();
const short = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const JOBS: Record<string, string> = { windows: "Show checks", bandsintown: "Bandsintown followers", daily: "Artist pages" };
const job = (k: string) => JOBS[k] ?? k;

/** A round step for a y axis that reaches `top` in about 4 gridlines. */
function niceStep(top: number) {
  const raw = top / 4, mag = 10 ** Math.floor(Math.log10(raw || 1));
  return ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
}

function tipStyle(px: number, w: number) {
  return px > w / 2 ? { right: `${100 - (px / w) * 100 + 2}%` } : { left: `${(px / w) * 100 + 2}%` };
}

/** Credits used so far this billing month, the line we're on to renewal, and what the month gives us. */
export function BurnUp({ u }: { u: Usage }) {
  const [hover, setHover] = useState<number | null>(null);
  const w = 760, h = 280, pad = { l: 56, r: 104, t: 16, b: 30 };
  const t0 = ms(u.cycle.start), t1 = ms(u.cycle.renews), now = new Date(u.generated_at).getTime();
  const available = u.spent + u.left_now;
  const end = u.spent + u.pace * u.cycle.days_left;
  const step = niceStep(Math.max(available, end) * 1.05);
  const top = Math.ceil((Math.max(available, end) * 1.05) / step) * step;
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * (w - pad.l - pad.r);
  const y = (v: number) => h - pad.b - (v / top) * (h - pad.t - pad.b);

  // cumulative at the end of each full day, and now
  let run = 0;
  const pts: { t: number; v: number; day: string; spent: number; partial: boolean }[] = [];
  for (const d of u.days) {
    run += d.spent;
    const partial = ms(d.day) + DAY > now;
    pts.push({ t: partial ? now : ms(d.day) + DAY, v: run, day: d.day, spent: d.spent, partial });
  }
  const line = [[t0, 0], ...pts.map((p) => [p.t, p.v])].map(([t, v]) => `${x(t)},${y(v)}`).join(" ");
  const runsOut = u.pace > 0 && end > available ? now + (u.left_now / u.pace) * DAY : null;
  const projEnd = runsOut ? [runsOut, available] : [t1, end];

  // hover: the days so far, then the projection's end
  const stops = [...pts.map((p) => p.t), t1];
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * w;
    setHover(stops.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };
  const hp = hover != null ? pts.find((p) => p.t === hover) : undefined;

  return (
    <div className="chart">
      <div className="legend">
        <span><i style={{ background: "var(--accent)" }} />Used</span>
        <span><i className="dash" />At this pace</span>
        <span><i style={{ background: "var(--amber)" }} />Available this month</span>
      </div>
      <div className="plot">
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}
             role="img" aria-label="Credits used this billing month" style={{ touchAction: "pan-y" }}>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="tick">{k(v)}</text>
            </g>
          ))}
          <text x={pad.l} y={h - 8} className="tick">{short(t0)}</text>
          <text x={x(now)} y={h - 8} textAnchor="middle" className="tick">Today</text>
          <text x={w - pad.r} y={h - 8} textAnchor="end" className="tick">Renews {short(t1)}</text>
          <line x1={x(now)} x2={x(now)} y1={pad.t} y2={h - pad.b} stroke="var(--line)" strokeDasharray="2 4" />

          <line x1={pad.l} x2={w - pad.r} y1={y(available)} y2={y(available)} stroke="var(--amber)" strokeWidth={2} />
          <text x={w - pad.r + 6} y={y(available) + 4} className="tick label">{k(available)}</text>

          <line x1={x(now)} y1={y(u.spent)} x2={x(projEnd[0])} y2={y(projEnd[1])} stroke="var(--accent)" strokeWidth={2}
                strokeDasharray="6 5" opacity={0.8} />
          {!runsOut && u.projected_left > 0 && (
            <g>
              <line x1={x(t1)} x2={x(t1)} y1={y(available)} y2={y(end)} stroke="var(--hot)" strokeWidth={2} />
              <text x={w - pad.r + 6} y={Math.max((y(available) + y(end)) / 2 + 4, y(available) + 22)} className="tick label hot">{k(u.projected_left)} left</text>
            </g>
          )}
          {runsOut && <circle cx={x(runsOut)} cy={y(available)} r={5} fill="var(--hot)" stroke="var(--bg)" strokeWidth={2} />}

          <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2} className="glow" style={{ color: "var(--accent)" }} />
          <circle cx={x(now)} cy={y(u.spent)} r={5} fill="var(--accent)" stroke="var(--bg)" strokeWidth={2} />
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={h - pad.b} stroke="var(--muted)" />}
        </svg>
        {hover != null && (
          <div className="tip" style={tipStyle(x(hover), w)}>
            {hp ? (
              <>
                <div className="muted">{short(ms(hp.day))}{hp.partial ? " (so far)" : ""}</div>
                <div>Spent that day <b>{n(hp.spent)}</b></div>
                <div>Used this month <b>{n(hp.v)}</b></div>
              </>
            ) : (
              <>
                <div className="muted">Renews {short(t1)}, at {n(u.pace)} a day</div>
                <div>Used by then <b>{n(Math.min(end, available))}</b></div>
                <div>Left over <b>{n(u.projected_left)}</b></div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Credits spent each day of the billing month, against each day's budget (from Dec 25 it follows the balance). */
export function Daily({ u }: { u: Usage }) {
  const [hover, setHover] = useState<number | null>(null);
  const w = 760, h = 240, pad = { l: 56, r: 104, t: 16, b: 30 };
  const slots = u.cycle.days;
  // the budget each day so far, then today's carried to renewal
  const budgets = Array.from({ length: slots }, (_, i) => (i < u.days.length - 1 ? u.days[i].budget : u.budget) ?? u.budget);
  const max = Math.max(...budgets, ...u.days.map((d) => d.spent)) * 1.08;
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const bw = (w - pad.l - pad.r) / slots;
  const x = (i: number) => pad.l + i * bw;
  const y = (v: number) => h - pad.b - (v / top) * (h - pad.t - pad.b);
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((((e.clientX - box.left) / box.width) * w - pad.l) / bw);
    setHover(i >= 0 && i < u.days.length ? i : null);
  };
  const hd = hover != null ? u.days[hover] : undefined;
  const bar = (i: number, v: number) => {
    const x0 = x(i) + 1, bwid = Math.max(1, bw - 2), y0 = y(v), base = y(0), r = Math.min(4, bwid / 2, base - y0);
    // rounded at the top only, anchored to the baseline
    return `M${x0},${base} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bwid - r} Q${x0 + bwid},${y0} ${x0 + bwid},${y0 + r} V${base} Z`;
  };
  const stepLine = budgets.map((b, i) => `${i ? "L" : "M"}${x(i)},${y(b)} H${x(i + 1)}`).join(" ");
  const today = u.days.length - 1;

  return (
    <div className="chart">
      <div className="legend">
        <span><i style={{ background: "var(--accent)" }} />Spent</span>
        <span><i style={{ background: "var(--amber)" }} />Budget</span>
      </div>
      <div className="plot">
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}
             role="img" aria-label="Credits spent each day against the day's budget" style={{ touchAction: "pan-y" }}>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="tick">{k(v)}</text>
            </g>
          ))}
          <text x={pad.l} y={h - 8} className="tick">{short(ms(u.cycle.start))}</text>
          <text x={x(today) + bw / 2} y={h - 8} textAnchor="middle" className="tick">Today</text>
          <text x={w - pad.r} y={h - 8} textAnchor="end" className="tick">{short(ms(u.cycle.renews))}</text>
          {u.days.map((d, i) => d.spent > 0 && (
            <path key={d.day} d={bar(i, d.spent)} fill="var(--accent)" opacity={hover == null || hover === i ? 0.85 : 0.4} />
          ))}
          <path d={stepLine} fill="none" stroke="var(--amber)" strokeWidth={2} strokeLinejoin="round" />
          <text x={w - pad.r + 6} y={y(u.budget) + 4} className="tick label">{k(u.budget)}/day</text>
        </svg>
        {hd && (
          <div className="tip" style={tipStyle(x(hover!) + bw / 2, w)}>
            <div className="muted">{short(ms(hd.day))}{hover === today ? " (so far)" : ""}</div>
            <div>Spent <b>{n(hd.spent)}</b> of <b>{n(hd.budget ?? u.budget)}</b></div>
            {Object.entries(hd.jobs).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="muted">{job(k)} {n(v)}</div>
            ))}
          </div>
        )}
      </div>
      <details>
        <summary>Every day</summary>
        <div className="scroll">
          <table>
            <thead><tr><th>Day (UTC)</th><th>Spent</th><th>Budget</th><th>By job</th></tr></thead>
            <tbody>
              {[...u.days].reverse().map((d) => (
                <tr key={d.day}>
                  <td>{short(ms(d.day))}</td>
                  <td>{n(d.spent)}</td>
                  <td>{d.budget == null ? "–" : n(d.budget)}</td>
                  <td>{Object.entries(d.jobs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${job(k)} ${n(v)}`).join(" · ") || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
