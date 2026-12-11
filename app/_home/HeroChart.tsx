"use client";

import { useEffect, useState } from "react";

// A made-up show, played on a loop: announced -> presale -> on sale -> sold out -> flip.
// Face value and resale are the two prices Flippt tracks for every show.

const PH = { announced: 0.02, presale: 0.15, onsale: 0.29, soldout: 0.58, flip: 0.94 };
type Stage = keyof typeof PH;
const STAGES: [Stage, string, string][] = [
  ["announced", "📣", "Announced"],
  ["presale", "🔑", "Presale"],
  ["onsale", "🎟️", "On sale"],
  ["soldout", "🔥", "Sold out"],
  ["flip", "🥞", "Flip!"],
];
const FACE = 45;
const PLAY = 12000, HOLD = 2600, FADE = 500, LOOP = PLAY + HOLD + FADE;

const WIDE = 640, NARROW = 400, H = 300, L = 44, R = 18, T = 34, B = 30;
const MAX = 200;
const y = (p: number) => T + (1 - p / MAX) * (H - T - B);

const wob = (u: number) => Math.sin(u * 91) * 2.2 + Math.sin(u * 37 + 1) * 3 + Math.sin(u * 211) * 1.2;
const ease = (s: number) => (s <= 0 ? 0 : s >= 1 ? 1 : s * s * (3 - 2 * s));
const seg = (u: number, a: number, b: number) => ease((u - a) / (b - a));

function resale(u: number): number | null {
  if (u < PH.onsale) return null;
  let p = 58 + 30 * Math.pow(Math.min(1, (u - PH.onsale) / (PH.soldout - PH.onsale)), 1.6);
  p += 62 * seg(u, PH.soldout, PH.soldout + 0.035); // sold out: resale jumps
  p -= 22 * seg(u, PH.soldout + 0.05, 0.84);         // settles
  p -= 36 * seg(u, 0.84, 0.895);                     // cold feet: sellers dump
  p += 85 * seg(u, 0.9, 0.965);                      // showtime surge
  p -= 10 * seg(u, 0.975, 1);
  return p + wob(u);
}
const face = (u: number) => (u >= PH.presale && u < PH.soldout ? FACE : null);

const N = 240;
const U = Array.from({ length: N + 1 }, (_, i) => i / N);
function path(f: (u: number) => number | null, upto: number, x: (u: number) => number) {
  let d = "", pen = false;
  for (const u of U) {
    if (u > upto) break;
    const v = f(u);
    if (v == null) { pen = false; continue; }
    d += `${pen ? "L" : "M"}${x(u).toFixed(1)},${y(v).toFixed(1)}`;
    pen = true;
  }
  const v = f(upto);
  if (pen && v != null) d += `L${x(upto).toFixed(1)},${y(v).toFixed(1)}`;
  return d;
}

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  a: (i / 18) * Math.PI * 2 + (i % 3) * 0.3,
  d: 30 + ((i * 7) % 24),
  c: ["#ffd84d", "#e0560b", "#2b6cd4", "#ff8fb1", "#7ed957"][i % 5],
}));

export function HeroChart() {
  const [ms, setMs] = useState(PLAY + 1000); // server render / reduced motion: the finished chart
  const [loop, setLoop] = useState(0);
  const [narrow, setNarrow] = useState(false); // phones get a narrower chart, so the labels stay readable

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 560px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, start = performance.now(), n = 0;
    const tick = (now: number) => {
      if (now - start >= LOOP) { start = now; n += 1; setLoop(n); }
      setMs(now - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const W = narrow ? NARROW : WIDE;
  const x = (v: number) => L + v * (W - L - R);
  const u = Math.min(1, ms / PLAY);
  const fading = ms > PLAY + HOLD;
  const passed = (k: Stage) => u >= PH[k];
  const current = [...STAGES].reverse().find(([k]) => passed(k))?.[0];
  const r = resale(u);
  const soldOut = passed("soldout");
  const flipped = passed("flip");
  const days = Math.max(0, Math.round((1 - u) * 90));
  const gain = r != null ? Math.round((r / FACE - 1) * 100) : 0;

  // the two price tags follow the playhead; keep them from overlapping
  const ry = r != null ? y(r) : 0;
  let fy = y(FACE);
  if (r != null && Math.abs(fy - ry) < 28) fy = ry + 28;
  // tags sit right of the playhead, and flip to its left near the end of the chart
  const tagX = x(u) + 12 + 104 <= W - 4 ? x(u) + 12 : x(u) - 116;

  return (
    <figure className={`chart${fading ? " fading" : ""}`}>
      <div className="chart-top">
        <div>
          <b>Butter &amp; the Syrups</b>
          <span>The Griddle · Fri night</span>
        </div>
        <span className="countdown">{u >= 1 ? "🎤 Showtime!" : `${days} days to show`}</span>
      </div>

      <ol className="stages" aria-hidden="true">
        {STAGES.map(([k, icon, label]) => (
          <li key={k} className={passed(k) ? (current === k ? "on now" : "on") : ""}>
            <span>{icon}</span> {label}
          </li>
        ))}
      </ol>

      <div className="legend">
        <span><i className="sw face" /> Face value</span>
        <span><i className="sw resale" /> Resale</span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label="Example show: face value stays at $45 until it sells out; resale climbs, spikes at the sell-out, dips, then surges just before showtime.">
        {[0, 50, 100, 150, 200].map((p) => (
          <g key={p}>
            <line x1={L} x2={W - R} y1={y(p)} y2={y(p)} className="grid" />
            <text x={L - 8} y={y(p) + 4} className="axis" textAnchor="end">${p}</text>
          </g>
        ))}

        {STAGES.map(([k, icon]) => passed(k) && (
          <g key={`${k}-${loop}`} className="marker">
            <line x1={x(PH[k])} x2={x(PH[k])} y1={T - 4} y2={H - B} />
            {k !== "flip" && <text x={x(PH[k])} y={T - 10} textAnchor="middle" className="pop">{icon}</text>}
          </g>
        ))}

        {soldOut && (
          <path d={`M${x(PH.soldout)},${y(FACE)}L${x(u)},${y(FACE)}`} className="line gone" />
        )}
        <path d={path(face, u, x)} className="line face" />
        <path d={path(resale, u, x)} className="line resale" />

        {soldOut && (
          <g key={`so-${loop}`} transform={`translate(${x(PH.soldout) + 10} ${y(FACE) + 38})`}>
            <g className="stamp">
              <rect x="0" y="-17" width="104" height="26" rx="5" />
              <text x="52" y="2" textAnchor="middle">SOLD OUT</text>
            </g>
          </g>
        )}
        {soldOut && (
          <g key={`cf-${loop}`} transform={`translate(${x(PH.soldout + 0.03)} ${y(resale(PH.soldout + 0.03) ?? 0)})`}>
            {CONFETTI.map((c, i) => (
              <rect key={i} className="confetti" x="-2.5" y="-4" width="5" height="8" rx="1.5" fill={c.c}
                style={{ "--dx": `${Math.cos(c.a) * c.d}px`, "--dy": `${Math.sin(c.a) * c.d}px`,
                  animationDelay: `${(i % 4) * 30}ms` } as React.CSSProperties} />
            ))}
          </g>
        )}

        {u < 1 && <line x1={x(u)} x2={x(u)} y1={T} y2={H - B} className="playhead" />}
        {face(u) != null && <circle cx={x(u)} cy={y(FACE)} r="5" className="dot face" />}
        {r != null && <circle cx={x(u)} cy={ry} r="5.5" className="dot resale" />}

        {u >= PH.presale && (
          <g transform={`translate(${tagX} ${fy - 11})`} className="tag">
            <rect width="104" height="22" rx="11" />
            <circle cx="12" cy="11" r="4" className={soldOut ? "gone-fill" : "face-fill"} />
            <text x="22" y="15">{soldOut ? "Face: gone!" : `Face $${FACE}`}</text>
          </g>
        )}
        {r != null && (
          <g transform={`translate(${tagX} ${ry - 11})`} className="tag">
            <rect width="104" height="22" rx="11" />
            <circle cx="12" cy="11" r="4" className="resale-fill" />
            <text x="22" y="15">Resale ${Math.round(r)}</text>
          </g>
        )}

        {flipped && (
          <g key={`fl-${loop}`} transform={`translate(${x(u)} ${ry - 34})`}>
            <g className="flipcake"><text textAnchor="middle" y="8" fontSize="26">🥞</text></g>
            <text className="gain" textAnchor="middle" y="-22">+{gain}%</text>
          </g>
        )}
        <text x={L} y={H - 8} className="axis">Announced</text>
        <text x={W - R} y={H - 8} className="axis" textAnchor="end">Showtime</text>
      </svg>
      <figcaption>A made-up show with made-up prices, to show what we watch. The real ones live behind the login.</figcaption>
    </figure>
  );
}
