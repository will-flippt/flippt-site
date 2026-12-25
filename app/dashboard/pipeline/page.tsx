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

const C = { list: "#2ef2ff", live: "#ff2e97", sample: "#ffb347", skipped: "#3b4068", full: "#2ef2ff", sparse: "#a78bfa", panel: "#e6ecff" };

type Part = { key: string; name: string; value: number; color: string; note: string };

/** One way of splitting the tracked shows: a bar, then each part as a row, then the total they add up to. */
function Breakdown({ title, parts, total, totalName }: { title: string; parts: Part[]; total: number; totalName: string }) {
  const sum = parts.reduce((a, p) => a + p.value, 0);
  return (
    <section className="breakdown">
      <h2 className="section">{title}</h2>
      <div className="bar" role="img" aria-label={title}>
        {parts.filter((p) => p.value > 0).map((p) => (
          <i key={p.key} style={{ flexGrow: p.value, background: p.color }} title={`${p.name}: ${n(p.value)}`} />
        ))}
      </div>
      <table className="adds">
        <tbody>
          {parts.map((p) => (
            <tr key={p.key}>
              <td><i style={{ background: p.color }} />{p.name}<small>{p.note}</small></td>
              <td className="num">{n(p.value)}</td>
              <td className="num muted">{pct(p.value / (sum || 1))}</td>
            </tr>
          ))}
          <tr className="total">
            <td>{totalName}</td>
            <td className="num">{n(sum)}</td>
            <td className="num muted">{sum === total ? "" : `≠ ${n(total)}`}</td>
          </tr>
        </tbody>
      </table>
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
      key: "full", name: "All reads", color: C.full, sub: `${pct(s.full_share)} of shows`,
      ticks: [...s.opening_h.map((h) => ({ x: open(h), label: `${hrs(h)} after on-sale` })),
              ...s.closing_h.map((h) => ({ x: close(h), label: `${hrs(h)} before show` }))],
      extra: <text x={(ph.mid + ph.last) / 2} y={52} textAnchor="middle" className="tick small">every {s.middle_every_d}d</text>,
    },
    {
      key: "sparse", name: "3 reads", color: C.sparse, sub: `the other ${pct(1 - s.full_share)}`,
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
    {
      key: "spare", name: "Untracked", color: "#8b91b5", sub: "off-list, leftovers",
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

/** What we track and how often; then what we know of but don't track; then where the data comes from
 *  (flippt-data onsale_watch writes pipeline.json every hour). Every breakdown adds up to its total. */
export default async function PipelinePage() {
  const p = await getPipeline();
  if (!p) return <p className="muted">No pipeline summary yet: the next hourly run (at :20) writes the first.</p>;
  const s = p.schedule, st = p.stages, total = p.watched.shows;
  const sum = (g: Record<string, number>) => Object.values(g).reduce((a, b) => a + b, 0);
  const u = p.untracked_list;
  const untracked = (u ? u.not_on_sale + u.middle + u.last_week_only : 0) + (p.classes.skipped ?? 0);

  return (
    <>
      <div className="top">
        <h1>Pipeline</h1>
        <p className="muted">As of {new Date(p.generated_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
      </div>

      <p className="headline">We&apos;re tracking <b className="big">{n(total)} shows</b>: each is read on a schedule, from its on-sale or its
        last week, until the show. Every breakdown below adds up to {n(total)}.</p>

      <Breakdown title="Why we track them" total={total} totalName="Tracked shows" parts={[
        { key: "list", name: "Artist on our list", value: p.watched.by_list.list ?? 0, color: C.list, note: "the artist is in the Spotify ranking" },
        { key: "live", name: "Off-list artist that sold out a show", value: p.watched.by_list.live ?? 0, color: C.live, note: `or played two nights in a row at one venue. ${n(p.artists.live_draw)} artists so far; all their shows are tracked` },
        { key: "sample", name: "Random off-list artist", value: p.watched.by_list.sample ?? 0, color: C.sample, note: `a fixed random ${pct(s.off_list_share)} of artists not on our list, to test whether they're worth tracking` },
        { key: "panel", name: "One of 50 fixed shows", value: p.watched.by_list.panel ?? 0, color: C.panel, note: "read twice a day for a complete price history" },
      ]} />

      <Breakdown title="How often we read them" total={total} totalName="Tracked shows" parts={[
        { key: "full", name: "All reads", value: p.watched.by_group.full ?? 0, color: C.full,
          note: `a random ${pct(s.full_share)} of shows: ${s.opening_h.map(hrs).join(", ")} after the on-sale; every ${s.middle_every_d} days; ${s.closing_h.map(hrs).join(", ")} before the show; StubHub daily once sold out` },
        { key: "sparse", name: "3 reads", value: p.watched.by_group.sparse ?? 0, color: C.sparse,
          note: `the other ${pct(1 - s.full_share)}, and always the ${s.marquee_acts} biggest artists: ${s.sparse_opening_h.map(hrs).join(", ")} after the on-sale; ${s.sparse_closing_h.map(hrs).join(", ")} before the show` },
        { key: "panel", name: "Twice a day", value: p.watched.by_group.panel ?? 0, color: C.panel,
          note: `the 50 fixed shows (${s.panel_hours_utc.map((h) => `${String(h).padStart(2, "0")}:20`).join(" and ")} UTC)` },
      ]} />

      <Breakdown title="Where they are now" total={total} totalName="Tracked shows" parts={[
        { key: "opening", name: "First 2 weeks on sale", value: sum(st.opening), color: "#2ef2ff", note: "the 14 days after the on-sale" },
        { key: "middle", name: "Middle", value: sum(st.middle), color: "#1f8fa0", note: "on sale more than 14 days, show more than 7 days away" },
        { key: "closing", name: "Last week", value: sum(st.closing), color: "#a78bfa", note: "the 7 days before the show" },
        { key: "sold", name: "Sold out", value: sum(st.sold_out), color: C.live, note: "we also read StubHub prices from here" },
      ]} />

      <section>
        <h2 className="section">When each group is read</h2>
        <Timeline p={p} />
        <p className="muted small-note">Hover a dot for when it happens. Not to scale: the first two weeks and the last week are stretched.</p>
      </section>

      <section className="breakdown">
        <h2 className="section">Shows we know of but don&apos;t track</h2>
        <table className="adds">
          <tbody>
            {u && (
              <>
                <tr className="group"><td colSpan={3}>Artist on our list</td></tr>
                <tr><td>On sale before we started (Dec 10), in the random {pct(s.full_share)}<small>read every {s.middle_every_d} days ({n(u.middle_read)} read in the last {s.middle_every_d}), tracked in their last week</small></td><td className="num">{n(u.middle)}</td><td /></tr>
                <tr><td>On sale before we started, the rest<small>not read until their last week, then tracked</small></td><td className="num">{n(u.last_week_only)}</td><td /></tr>
                <tr><td>Not on sale yet<small>tracked from their on-sale</small></td><td className="num">{n(u.not_on_sale)}</td><td /></tr>
              </>
            )}
            <tr className="group"><td colSpan={3}>Artist off our list</td></tr>
            <tr><td>Going on sale now or in their last week<small>not tracked: at most two reads each, only with leftover credits</small></td><td className="num">{n(p.classes.skipped)}</td><td /></tr>
            <tr className="total"><td>Known, not tracked</td><td className="num">{n(untracked)}</td><td /></tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="section">Where the data comes from</h2>
        <table className="small sources">
          <tbody>
            <tr><td>Artists</td><td>Spotify monthly listeners for {n(p.artists.ranked)} artists (kworb, free, daily). That ranking is our list. {n(p.artists.active)} of them have upcoming US shows on Ticketmaster.</td></tr>
            <tr><td>Shows</td><td>Ticketmaster Discovery API (free): the on-sale feed and the last-week feed, every 4 hours, and each listed artist&apos;s upcoming shows.</td></tr>
            <tr><td>Face value, sold out or not</td><td>The Ticketmaster or TicketWeb event page, or the venue&apos;s own seller (AXS and others), loaded through Context.dev: {s.credits_per_read} credits a page.</td></tr>
            <tr><td>Resale</td><td>Ticketmaster resale listings on the same page; StubHub when face value is gone or the read was unclear.</td></tr>
            <tr><td>Artist demand</td><td>Bandsintown followers (Context.dev, 15 pages a day).</td></tr>
          </tbody>
        </table>
      </section>
    </>
  );
}
