import type { Metadata } from "next";
import { getPipeline, type Pipeline, type Schedule } from "@/lib/s3";
import { Moves } from "./Moves";
import "../dashboard.css";
import "../runs/runs.css";
import "../usage/usage.css";
import "./pipeline.css";

export const metadata: Metadata = { title: "Pipeline · Flippt", robots: { index: false } };
export const dynamic = "force-dynamic";

const n = (x: number | undefined) => Math.round(x ?? 0).toLocaleString();
const pct = (x: number) => `${Math.round(x * 100)}%`;
const hrs = (h: number) => (h % 24 === 0 ? `${h / 24}d` : `${h}h`);

const C = { list: "#2ef2ff", live: "#ff2e97", sample: "#ffb347", skipped: "#3b4068", full: "#2ef2ff", sparse: "#a78bfa", panel: "#e6ecff" };

type Why = { key: string; text: string };
type Bucket = { key: Schedule; name: string; reads: string; why: Why[] };

/** The read schedules, most reads first, with what each one reads and why a show has it. */
function buckets(p: Pipeline, side: "list" | "off"): Bucket[] {
  const s = p.schedule;
  const all = `${s.opening_h.map(hrs).join(", ")} after the on-sale; every ${s.middle_every_d} days; ${s.closing_h.map(hrs).join(", ")} before the show`;
  const three = `${s.sparse_opening_h.map(hrs).join(", ")} after the on-sale; ${s.sparse_closing_h.map(hrs).join(", ")} before the show`;
  const before = "went on sale before we started on Dec 10, so we missed its on-sale";
  return side === "list" ? [
    { key: "twice_daily", name: "Twice a day", reads: `${s.panel_hours_utc.map((h) => `${String(h).padStart(2, "0")}:20`).join(" and ")} UTC, every day`,
      why: [{ key: "fixed", text: "one of 50 fixed shows, read often for a complete price history" }] },
    { key: "all_reads", name: "All reads", reads: all,
      why: [{ key: "random", text: `went on sale since Dec 10 and a random pick put it in the ${pct(s.full_share)} that get every read` }] },
    { key: "three_reads", name: "3 reads", reads: three,
      why: [{ key: "random", text: `went on sale since Dec 10; the other ${pct(1 - s.full_share)} of the random pick` },
            { key: "biggest", text: `by one of the ${s.marquee_acts} biggest artists (their shows always get 3 reads)` }] },
    { key: "every_14d", name: "Every 14 days, then its last week", reads: `every ${s.middle_every_d} days; then ${s.closing_h.map(hrs).join(", ")} before the show`,
      why: [{ key: "older_random", text: `${before}; in the random ${pct(s.full_share)}` }] },
    { key: "last_week_only", name: "Last week only", reads: "in the 7 days before the show",
      why: [{ key: "four", text: `${before}; now in its last week. In the random ${pct(s.full_share)}: ${s.closing_h.map(hrs).join(", ")} before` },
            { key: "two", text: `same, the other ${pct(1 - s.full_share)}: ${s.sparse_closing_h.map(hrs).join(", ")} before` }] },
    { key: "not_read", name: "Not read", reads: "",
      why: [{ key: "older_rest", text: `${before}; not in the random ${pct(s.full_share)}. First read 7 days before the show` },
            { key: "not_on_sale", text: "not on sale yet. First read after its on-sale" }] },
  ] : [
    { key: "twice_daily", name: "Twice a day", reads: "", why: [{ key: "fixed", text: "one of the 50 fixed shows" }] },
    { key: "all_reads", name: "All reads", reads: all,
      why: [{ key: "sold_out", text: `the artist sold out a show we read, or played two nights in a row at one venue (${n(p.artists.live_draw)} artists): tracked for good` },
            { key: "random", text: `the artist is in the random ${pct(s.off_list_share)} of off-list artists we track (grows with leftover credits)` }] },
    { key: "last_week_only", name: "Last week only", reads: "in the 7 days before the show",
      why: [{ key: "four", text: `same artists; the show ${before}` }] },
    { key: "not_read", name: "Not read", reads: "",
      why: [{ key: "not_picked", text: `the artist isn't in the ${pct(s.off_list_share)}. When credits would be left over, the share goes up 5 points a day` }] },
  ];
}

const total = (o: Record<string, number> | undefined) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);

/** One side of the tree: read (by schedule, each split by why) and not read, with the sums at every level. */
function Side({ p, side, title }: { p: Pipeline; side: "list" | "off"; title: string }) {
  const t = p.tree![side];
  const bs = buckets(p, side).filter((b) => total(t[b.key]) > 0);
  const read = bs.filter((b) => b.key !== "not_read");
  const nRead = read.reduce((a, b) => a + total(t[b.key]), 0);
  const nNot = total(t.not_read);
  const row = (b: Bucket) => (
    <div key={b.key} className="sched">
      <div className="sched-top"><b>{b.name}</b><span className="num">{n(total(t[b.key]))}</span></div>
      {b.reads && <div className="reads">{b.reads}</div>}
      <ul>
        {b.why.filter((w) => (t[b.key]?.[w.key] ?? 0) > 0).map((w) => (
          <li key={w.key}><span>{w.text}</span><span className="num">{n(t[b.key]?.[w.key])}</span></li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="side">
      <h2><span>{title}</span><span className="num">{n(nRead + nNot)}</span></h2>
      <h3><span>Read</span><span className="num">{n(nRead)}</span></h3>
      {read.map(row)}
      <h3><span>Not read</span><span className="num">{n(nNot)}</span></h3>
      {bs.filter((b) => b.key === "not_read").map((b) => (
        <div key={b.key} className="sched">
          <ul>
            {b.why.filter((w) => (t.not_read?.[w.key] ?? 0) > 0).map((w) => (
              <li key={w.key}><span>{w.text}</span><span className="num">{n(t.not_read?.[w.key])}</span></li>
            ))}
          </ul>
        </div>
      ))}
    </section>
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
      key: "full", name: "All reads", color: C.full, sub: "see the counts above",
      ticks: [...s.opening_h.map((h) => ({ x: open(h), label: `${hrs(h)} after on-sale` })),
              ...s.closing_h.map((h) => ({ x: close(h), label: `${hrs(h)} before show` }))],
      extra: <text x={(ph.mid + ph.last) / 2} y={52} textAnchor="middle" className="tick small">every {s.middle_every_d}d</text>,
    },
    {
      key: "sparse", name: "3 reads", color: C.sparse, sub: "see the counts above",
      ticks: [...s.sparse_opening_h.map((h) => ({ x: open(h), label: `${hrs(h)} after on-sale` })),
              ...s.sparse_closing_h.map((h) => ({ x: close(h), label: `${hrs(h)} before show` }))],
    },
    {
      key: "panel", name: "50 fixed", color: C.panel, sub: "twice a day",
      ticks: Array.from({ length: 24 }, (_, i) => ({ x: ph.on + ((ph.show - ph.on) * (i + 0.5)) / 24, label: `${s.panel_hours_utc.map((h) => `${String(h).padStart(2, "0")}:20`).join(" & ")} UTC, every day` })),
    },
    {
      key: "resale", name: "StubHub", color: C.live, sub: "once sold out",
      ticks: [
        ...Array.from({ length: 8 }, (_, i) => ({ x: ph.mid - 40 + i * ((close(s.resale_near_h) - ph.mid + 40) / 8), label: `all-reads shows: every ${s.resale_every_h}h once sold out` })),
        ...Array.from({ length: 8 }, (_, i) => ({ x: close(s.resale_near_h) + i * ((ph.show - close(s.resale_near_h)) / 8), label: `all-reads shows: every ${s.resale_near_every_h}h in the last ${hrs(s.resale_near_h)}` })),
      ],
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
              {l.key === "full" && <line x1={ph.mid + 8} x2={ph.last - 8} y1={y} y2={y} stroke={l.color} strokeDasharray="2 10" strokeWidth={6} strokeLinecap="round" opacity={0.6}><title>{`Between: one read every ${s.middle_every_d} days`}</title></line>}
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

/** Every upcoming show we know of, once: is the artist on our Spotify list; do we read the show; how often, and
 *  why (flippt-data onsale_watch writes pipeline.json every hour). Every level adds up. */
export default async function PipelinePage() {
  const p = await getPipeline();
  if (!p) return <p className="muted">No pipeline summary yet: the next hourly run (at :20) writes the first.</p>;
  if (!p.tree) return <p className="muted">The next hourly run (at :20) writes the new breakdown.</p>;
  const sideTotal = (side: "list" | "off") => Object.values(p.tree![side]).reduce((a, o) => a + total(o), 0);
  const known = sideTotal("list") + sideTotal("off");
  const notRead = total(p.tree.list.not_read) + total(p.tree.off.not_read);

  return (
    <>
      <div className="top">
        <h1>Pipeline</h1>
        <p className="muted">As of {new Date(p.generated_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
      </div>

      <p className="headline">We know of <b className="big">{n(known)}</b> upcoming shows and read <b className="big">{n(known - notRead)}</b> of them.
        Each show is counted once; every number below adds up to the one above it.</p>

      <div className="tree">
        <Side p={p} side="list" title="Artist on our Spotify list" />
        <Side p={p} side="off" title="Artist not on our list" />
      </div>
      <p className="muted small-note">Once a show is seen sold out, we also read its StubHub prices ({n(p.watched.sold_out_seen)} shows so far).</p>

      <section>
        <h2 className="section">How a show moves between schedules</h2>
        <Moves />
      </section>

      <section>
        <h2 className="section">When each schedule reads</h2>
        <Timeline p={p} />
        <p className="muted small-note">Hover a dot for when it happens. Not to scale: the first two weeks and the last week are stretched.</p>
      </section>

      <section>
        <h2 className="section">Where the data comes from</h2>
        <table className="small sources">
          <tbody>
            <tr><td>Artists</td><td>Spotify monthly listeners for {n(p.artists.ranked)} artists (kworb, free, daily). That ranking is our list. {n(p.artists.active)} of them have upcoming US shows on Ticketmaster.</td></tr>
            <tr><td>Shows</td><td>Ticketmaster Discovery API (free): shows going on sale and shows in their last week, every 4 hours, and each listed artist&apos;s upcoming shows.</td></tr>
            <tr><td>Face value, sold out or not</td><td>The Ticketmaster or TicketWeb event page, or the venue&apos;s own seller (AXS and others), loaded through Context.dev: {p.schedule.credits_per_read} credits a page.</td></tr>
            <tr><td>Resale</td><td>Ticketmaster resale listings on the same page; StubHub when face value is gone or the read was unclear.</td></tr>
            <tr><td>Artist demand</td><td>Bandsintown followers (Context.dev, 15 pages a day).</td></tr>
          </tbody>
        </table>
      </section>
    </>
  );
}
