import type { Metadata } from "next";
import { getPipeline, type Pipeline } from "@/lib/s3";
import "../dashboard.css";
import "../runs/runs.css";
import "../usage/usage.css";
import "./pipeline.css";

export const metadata: Metadata = { title: "Pipeline · Flippt", robots: { index: false } };
export const dynamic = "force-dynamic";

const n = (x: number | undefined) => Math.round(x ?? 0).toLocaleString();
const pct = (x: number) => `${Math.round(x * 100)}%`;
const hrs = (h: number) => (h % 24 === 0 ? `${h / 24}d` : `${h}h`);

const C = { list: "#2ef2ff", live: "#ff2e97", sample: "#ffb347", skipped: "#3b4068", full: "#2ef2ff", sparse: "#a78bfa", panel: "#ffb347" };

/** A part-to-whole bar: segments with a 2px gap, each named and counted underneath. */
function Split({ parts, label }: { parts: { key: string; name: string; value: number; color: string; note: string }[]; label: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <figure className="split-bar" aria-label={label}>
      <div className="bar">
        {parts.filter((p) => p.value > 0).map((p) => (
          <i key={p.key} style={{ flexGrow: p.value, background: p.color }} title={`${p.name}: ${n(p.value)} (${pct(p.value / total)})`} />
        ))}
      </div>
      <ul>
        {parts.map((p) => (
          <li key={p.key}>
            <i style={{ background: p.color }} />
            <div><b>{n(p.value)}</b> {p.name} <span className="muted">{pct(p.value / total)}</span><small>{p.note}</small></div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** When each group is read, across a show's life. Not to scale: the first two weeks and the last week are stretched
 *  (hours on a log scale) because that's where the reads are. */
function Timeline({ p }: { p: Pipeline }) {
  const s = p.schedule;
  const w = 1000, left = 150, right = 20;
  const span = w - left - right;
  // phases: announced | first 2 weeks on sale | middle | last week | show
  const ph = { ann: left, on: left + span * 0.1, mid: left + span * 0.5, last: left + span * 0.66, show: left + span * 0.97 };
  const open = (h: number) => ph.on + (Math.log(h + 1) / Math.log(s.opening_h[s.opening_h.length - 1] + 1)) * (ph.mid - ph.on);
  const close = (h: number) => ph.show - (Math.log(h + 1) / Math.log(s.closing_h[0] + 1)) * (ph.show - ph.last);
  const lanes: { key: string; name: string; color: string; sub: string; ticks: { x: number; label: string }[]; extra?: React.ReactNode }[] = [
    {
      key: "full", name: "Full", color: C.full, sub: `${pct(s.full_share)} of shows`,
      ticks: [...s.opening_h.map((h) => ({ x: open(h), label: `${hrs(h)} after on-sale` })),
              ...s.closing_h.map((h) => ({ x: close(h), label: `${hrs(h)} before show` }))],
      extra: <text x={(ph.mid + ph.last) / 2} y={52} textAnchor="middle" className="tick small">every {s.middle_every_d}d</text>,
    },
    {
      key: "sparse", name: "Sparse", color: C.sparse, sub: `the other ${pct(1 - s.full_share)}`,
      ticks: [...s.sparse_opening_h.map((h) => ({ x: open(h), label: `${hrs(h)} after on-sale` })),
              ...s.sparse_closing_h.map((h) => ({ x: close(h), label: `${hrs(h)} before show` }))],
    },
    {
      key: "panel", name: "Panel", color: C.panel, sub: "twice a day",
      ticks: Array.from({ length: 24 }, (_, i) => ({ x: ph.on + ((ph.show - ph.on) * (i + 0.5)) / 24, label: `${s.panel_hours_utc.map((h) => `${String(h).padStart(2, "0")}:20`).join(" & ")} UTC, every day` })),
    },
    {
      key: "resale", name: "StubHub", color: C.live, sub: "once sold out",
      ticks: [
        ...Array.from({ length: 8 }, (_, i) => ({ x: ph.mid - 40 + i * ((close(s.resale_near_h) - ph.mid + 40) / 8), label: `full: every ${s.resale_every_h}h once sold out` })),
        ...Array.from({ length: 8 }, (_, i) => ({ x: close(s.resale_near_h) + i * ((ph.show - close(s.resale_near_h)) / 8), label: `full: every ${s.resale_near_every_h}h in the last ${hrs(s.resale_near_h)}` })),
      ],
    },
    {
      key: "spare", name: "Skipped", color: "#8b91b5", sub: "leftover credits",
      ticks: [{ x: open(24), label: "1 to 7 days after on-sale (once)" }, { x: close(24), label: "in the last 30 hours (once)" }],
    },
  ];
  const laneH = 46, top = 46, h = top + lanes.length * laneH + 24;
  return (
    <div className="timeline scroll">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="When each group of shows is read, across a show's life">
        {[["Announced", ph.ann, ph.on], ["First 2 weeks on sale", ph.on, ph.mid], ["Middle", ph.mid, ph.last], ["Last week", ph.last, ph.show]].map(([name, a, b]) => (
          <g key={name as string}>
            <rect x={a as number} y={top - 30} width={(b as number) - (a as number) - 2} height={h - top - 8} className="phase" />
            <text x={((a as number) + (b as number)) / 2} y={top - 14} textAnchor="middle" className="tick phase-name">{name}</text>
          </g>
        ))}
        <line x1={ph.on} x2={ph.on} y1={top - 30} y2={h - 8} className="moment" />
        <text x={ph.on + 4} y={h - 12} className="tick">on sale</text>
        <line x1={ph.show} x2={ph.show} y1={top - 30} y2={h - 8} className="moment" />
        <text x={ph.show - 4} y={h - 12} textAnchor="end" className="tick">show</text>
        {lanes.map((l, i) => {
          const y = top + i * laneH + laneH / 2;
          return (
            <g key={l.key}>
              <text x={8} y={y - 2} className="lane-name">{l.name}</text>
              <text x={8} y={y + 13} className="tick">{l.sub}</text>
              <line x1={ph.on} x2={ph.show} y1={y} y2={y} stroke="var(--line)" />
              {l.key === "full" && <line x1={ph.mid + 8} x2={ph.last - 8} y1={y} y2={y} stroke={l.color} strokeDasharray="2 10" strokeWidth={6} strokeLinecap="round" opacity={0.6}><title>{`Middle stretch: one read every ${s.middle_every_d} days`}</title></line>}
              {l.ticks.map((t, j) => (
                <circle key={j} cx={t.x} cy={y} r={l.key === "panel" || l.key === "resale" ? 3 : 6} fill={l.color} stroke="var(--bg)" strokeWidth={2}>
                  <title>{`${l.name}: ${t.label}`}</title>
                </circle>
              ))}
              {l.key === "full" && <g transform={`translate(0 ${y - 30})`}>{l.extra}</g>}
              {l.key === "full" && l.ticks.map((t, j) => (
                <text key={`t${j}`} x={t.x} y={y + 22} textAnchor="middle" className="tick small">{t.label.split(" ")[0]}</text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** How a show gets into our data: where shows come from, which we read, how closely, and when
 *  (flippt-data onsale_watch writes pipeline.json every hour). */
export default async function PipelinePage() {
  const p = await getPipeline();
  if (!p) return <p className="muted">No pipeline summary yet: the next hourly run (at :20) writes the first.</p>;
  const s = p.schedule, st = p.stages;
  const sum = (g: Record<string, number>) => Object.values(g).reduce((a, b) => a + b, 0);

  return (
    <>
      <div className="top">
        <h1>Pipeline</h1>
        <p className="muted">Counts as of {new Date(p.generated_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
      </div>
      <p className="muted">How a show gets into our data: where we find it, whether we spend credits on it, and when we read it.</p>

      <ol className="flow">
        <li>
          <h2 className="section">1 · Where shows come from <span>free</span></h2>
          <div className="tiles">
            <div><span>Artists ranked</span><b>{n(p.artists.ranked)}</b><small>Spotify monthly listeners (kworb), daily. This is our artist list.</small></div>
            <div><span>Touring in the US</span><b>{n(p.artists.active)}</b><small>with upcoming Ticketmaster shows. {n(p.artists.dormant)} not touring, {n(p.artists.not_on_tm)} not on Ticketmaster.</small></div>
            <div><span>On-sale feed</span><b>{n(p.feeds.onsale)}</b><small>shows announced or just on sale ({n(p.feeds.onsale_upcoming)} not on sale yet). Every 4 hours.</small></div>
            <div><span>Last-week feed</span><b>{n(p.feeds.closing)}</b><small>shows in their last 7 days. Every 4 hours.</small></div>
          </div>
        </li>
        <li>
          <h2 className="section">2 · Which we read <span>{n(p.feeds.shows)} shows in the feeds</span></h2>
          <Split label="Which shows in the feeds we spend credits on" parts={[
            { key: "list", name: "on our list", value: p.classes.list ?? 0, color: C.list, note: "an artist in the Spotify ranking" },
            { key: "live", name: "live-draw acts", value: p.classes.live ?? 0, color: C.live, note: `${n(p.artists.live_draw)} off-list acts that sold out or played back-to-back nights` },
            { key: "sample", name: "off-list sample", value: p.classes.sample ?? 0, color: C.sample, note: `${pct(s.off_list_share)} of other artists, fixed` },
            { key: "skipped", name: "skipped", value: p.classes.skipped ?? 0, color: C.skipped, note: "the rest: read only with leftover credits" },
          ]} />
        </li>
        <li>
          <h2 className="section">3 · How closely <span>{n(p.watched.shows)} shows watched</span></h2>
          <Split label="Watched shows by group" parts={[
            { key: "full", name: "full", value: p.watched.by_group.full ?? 0, color: C.full, note: `a random ${pct(s.full_share)}: every read below` },
            { key: "sparse", name: "sparse", value: p.watched.by_group.sparse ?? 0, color: C.sparse, note: `the rest, and always the ${s.marquee_acts} biggest acts: three reads` },
            { key: "panel", name: "panel", value: p.watched.by_group.panel ?? 0, color: C.panel, note: "complete-data subsample: read twice a day" },
          ]} />
        </li>
        <li>
          <h2 className="section">4 · When we read <span>{s.credits_per_read} credits a page</span></h2>
          <Timeline p={p} />
          <div className="tiles stages">
            <div><span>First 2 weeks on sale</span><b>{n(sum(st.opening))}</b><small>{n(st.opening.full)} full · {n(st.opening.sparse)} sparse · {n(st.opening.panel)} panel</small></div>
            <div><span>Middle</span><b>{n(sum(st.middle))}</b><small>{n(st.middle.full)} full · {n(st.middle.sparse)} sparse · {n(st.middle.panel)} panel</small></div>
            <div><span>Last week</span><b>{n(sum(st.closing))}</b><small>{n(st.closing.full)} full · {n(st.closing.sparse)} sparse · {n(st.closing.panel)} panel</small></div>
            <div><span>Sold out</span><b className="hot">{n(sum(st.sold_out))}</b><small>StubHub from here · {n(st.sold_out.full)} full · {n(st.sold_out.sparse)} sparse</small></div>
          </div>
        </li>
        <li>
          <h2 className="section">5 · Where each read comes from</h2>
          <table className="small sources">
            <tbody>
              <tr><td>Face value, sold out or not</td><td>The Ticketmaster or TicketWeb event page, or the venue&apos;s own seller (AXS and others), loaded through Context.dev</td></tr>
              <tr><td>Resale</td><td>Ticketmaster resale listings on the same page; StubHub when face value is gone or the read was unclear</td></tr>
              <tr><td>Show listings</td><td>Ticketmaster Discovery API (free)</td></tr>
              <tr><td>Artist demand</td><td>Spotify monthly listeners (kworb, free, daily); Bandsintown followers (Context.dev, 15 pages a day)</td></tr>
            </tbody>
          </table>
        </li>
      </ol>
      <p className="note">
        {n(p.watched.sold_out_seen)} watched shows seen sold out so far. {n(p.watched.stopped_off_list)} shows we used to watch stopped when
        reads became list-only. Hover a dot for when it happens.
      </p>
    </>
  );
}
