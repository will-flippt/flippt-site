// A night skyline for the landing page's backdrop: towers with a few lit windows, drawn once (no randomness at
// render, so server and browser draw the same city).

const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const W = 1600, H = 420;
const TOWERS = (() => {
  const out: { x: number; w: number; h: number; far: boolean; lit: [number, number, string][] }[] = [];
  for (const far of [true, false]) {
    let x = -20, i = far ? 0 : 500;
    while (x < W) {
      const w = 34 + rnd(i) * (far ? 60 : 90);
      const h = (far ? 150 : 70) + rnd(i + 1) * (far ? 230 : 200);
      const lit: [number, number, string][] = [];
      for (let r = 0; r < h / 14 - 1; r++)
        for (let c = 0; c < w / 10 - 1; c++) {
          const k = rnd(i * 31 + r * 7 + c * 13);
          if (k > (far ? 0.93 : 0.9)) lit.push([x + 6 + c * 10, H - h + 10 + r * 14, k > 0.975 ? "#ff2e97" : k > 0.95 ? "#2ef2ff" : "#ffb347"]);
        }
      out.push({ x, w, h, far, lit });
      x += w + (far ? 4 : 10) + rnd(i + 2) * 18;
      i += 3;
    }
  }
  return out;
})();

export function Skyline() {
  return (
    <svg className="skyline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="tower-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1030" />
          <stop offset="1" stopColor="#0b0a18" />
        </linearGradient>
        <linearGradient id="tower-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0b1c" />
          <stop offset="1" stopColor="#05050b" />
        </linearGradient>
      </defs>
      {TOWERS.map((t, i) => (
        <g key={i} opacity={t.far ? 0.75 : 1}>
          <rect x={t.x} y={H - t.h} width={t.w} height={t.h} fill={`url(#tower-${t.far ? "far" : "near"})`} />
          {!t.far && <rect x={t.x} y={H - t.h} width={t.w} height="2" fill="#2ef2ff" opacity=".35" />}
          {t.lit.map(([x, y, c], j) => <rect key={j} x={x} y={y} width="4" height="6" fill={c} opacity={t.far ? 0.5 : 0.8} />)}
        </g>
      ))}
    </svg>
  );
}
