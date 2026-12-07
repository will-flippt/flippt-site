"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ShowRow, Summary } from "@/lib/s3";
import { fmtPrice } from "./EventTable";

type SortKey =
  | "date" | "artist" | "venue" | "status" | "tm_face" | "tm_resale" | "sh_min" | "sg_min" | "best_resale" | "resale_vs_face";

const fmtDate = (d: string) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit", weekday: "short" }) : "—";
const fmtListeners = (n: number | null) =>
  n == null ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M listeners` : `${Math.round(n / 1e3)}K listeners`;
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const pct = (x: number | null) => (x == null ? "—" : `${x >= 0 ? "+" : ""}${Math.round(x * 100)}%`);

const sortValue = (r: ShowRow, k: SortKey): string | number | null => {
  switch (k) {
    case "artist": return r.artist_name.toLowerCase();
    case "venue": return `${r.state} ${r.city} ${r.venue}`.toLowerCase();
    case "date": return r.date;
    case "status": return STATUS_ORDER[r.primary_status ?? "unknown"] ?? 9;
    default: return r[k];
  }
};

const STATUS_ORDER: Record<string, number> = {
  sold_out: 0, resale_only: 1, on_sale: 2, not_on_sale_yet: 3, unknown: 4, offsale: 5, postponed: 6, rescheduled: 7, cancelled: 8,
};
const STATUS_STYLE: Record<string, [string, string]> = {
  sold_out: ["Sold out", "#ffb86b"],
  resale_only: ["Resale only", "#ffb86b"],
  on_sale: ["On sale", "#7ee787"],
  not_on_sale_yet: ["Not on sale", "var(--muted)"],
  cancelled: ["Cancelled", "#ff8a80"],
  postponed: ["Postponed", "#ff8a80"],
  rescheduled: ["Rescheduled", "var(--muted)"],
  offsale: ["Off sale", "var(--muted)"],
  unknown: ["—", "#5c5c58"],
};

const th: React.CSSProperties = {
  textAlign: "left", color: "var(--muted)", fontWeight: 500, fontSize: 12, textTransform: "uppercase",
  letterSpacing: ".04em", padding: "8px", borderBottom: "1px solid var(--line)", whiteSpace: "nowrap",
  cursor: "pointer", userSelect: "none", position: "sticky", top: 0, background: "var(--bg)",
};
const td: React.CSSProperties = { padding: "8px", borderBottom: "1px solid var(--line)", verticalAlign: "top" };
const num: React.CSSProperties = { ...td, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
const dim = "#5c5c58";

function Cell({ v, href, sub, hi }: { v: number | null; href?: string | null; sub?: string; hi?: boolean }) {
  if (v == null) return <span style={{ color: dim }}>—</span>;
  const inner = (
    <>
      <b style={{ color: hi ? "var(--accent)" : undefined, fontWeight: 600 }}>{fmtPrice(v)}</b>
      {sub && <div style={{ color: "var(--muted)", fontSize: 11 }}>{sub}</div>}
    </>
  );
  return href ? <a href={href} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>{inner}</a> : inner;
}

/** Data-pipeline freshness: the daily run must not silently lapse. */
function HealthBanner({ health, jobs }: { health?: Summary["health"]; jobs?: Summary["jobs"] }) {
  const hours = health?.finished_at ? (Date.now() - new Date(health.finished_at).getTime()) / 36e5 : null;
  let msg: string | null = null;
  if (!health) msg = "No daily-run health file yet.";
  else if (health.status === "running" && (Date.now() - new Date(health.started_at).getTime()) / 36e5 > 3)
    msg = `Daily run started ${new Date(health.started_at).toLocaleString()} and never finished.`;
  else if (hours != null && hours > 30) msg = `Last daily run finished ${Math.round(hours)}h ago — the schedule may have lapsed.`;
  else if (health.status === "failed") msg = `Last daily run failed (${health.errors.length} errors).`;
  if (!msg) {
    const jobsAge = jobs ? (Date.now() - new Date(jobs.checked_at).getTime()) / 36e5 : null;
    if (jobsAge == null) msg = "No job status available.";
    else if (jobsAge > 3) msg = `Job monitor hasn't reported for ${Math.round(jobsAge)}h. The worker may be down.`;
    else if (jobs!.problems.length) msg = `${jobs!.problems.join("; ")}.`;
  }
  const ok = !msg;
  const detail = health
    ? `${health.run_date}: ${health.done.length} artists refreshed` +
      (health.deferred_budget.length ? `, ${health.deferred_budget.length} deferred (credit cap)` : "") +
      (health.errors.length ? `, ${health.errors.length} errors` : "") +
      (health.credits_left != null ? ` · ${health.credits_left} credits left` : "")
    : "";
  return (
    <div
      style={{
        marginTop: 12, padding: "8px 12px", borderRadius: 6, fontSize: 13,
        background: ok ? "transparent" : "#2a1a1a",
        border: `1px solid ${ok ? "var(--line)" : "#5a2a2a"}`,
        color: ok ? "var(--muted)" : "#ff6b6b",
      }}
    >
      {ok ? `Daily run ${health!.status} · ` : `⚠ ${msg} `}
      {detail}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [state, setState] = useState("");
  const [faceOnly, setFaceOnly] = useState(false);
  const [aboveFace, setAboveFace] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "date", dir: 1 });

  useEffect(() => {
    fetch("/api/summary", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || r.statusText);
        setData(body);
      })
      .catch((e) => setError(String(e?.message || e)));
  }, []);

  const states = useMemo(
    () => (data ? [...new Set(data.events.map((e) => e.state).filter(Boolean))].sort() : []),
    [data]
  );

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const out = data.events.filter(
      (r) =>
        (!needle || `${r.artist_name} ${r.venue} ${r.city}`.toLowerCase().includes(needle)) &&
        (!state || r.state === state) &&
        (!faceOnly || r.tm_face != null) &&
        (!aboveFace || (r.resale_vs_face ?? -1) > 0)
    );
    out.sort((a, b) => {
      const x = sortValue(a, sort.key), y = sortValue(b, sort.key);
      if (x == null && y == null) return 0;
      if (x == null) return 1; // blanks always last
      if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
    return out;
  }, [data, q, state, faceOnly, aboveFace, sort]);

  if (error)
    return (
      <div style={{ padding: 16, background: "#2a1a1a", border: "1px solid #5a2a2a", borderRadius: 6, color: "#ff6b6b" }}>
        Error loading /api/summary: {error}
      </div>
    );
  if (!data) return <p style={{ color: "var(--muted)" }}>Loading shows…</p>;

  const ev = data.events;
  const priced = ev.filter((e) => e.best_resale != null);
  const spreads = ev.map((e) => e.resale_vs_face).filter((x): x is number => x != null);
  const tiles: [string | number, string][] = [
    [ev.length, "US shows"],
    [data.artists.filter((a) => a.events > 0).length, "Artists touring"],
    [priced.length, "Shows with resale prices"],
    [ev.filter((e) => e.tm_face != null).length, "Shows with face value"],
    [pct(median(spreads)), "Median resale vs face"],
    [spreads.filter((x) => x > 0).length, "Reselling above face"],
    [ev.filter((e) => e.sold_out === true).length, "Primary sold out"],
    [`${ev.filter((e) => e.sold_out != null).length}/${ev.length}`, "Label observed"],
    [ev.filter((e) => e.is_ga).length, "GA shows"],
  ];

  const header = (key: SortKey, label: string, right = false, title?: string) => (
    <th
      style={{ ...th, textAlign: right ? "right" : "left", color: sort.key === key ? "var(--fg)" : th.color }}
      title={title}
      onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === "date" || key === "artist" || key === "venue" ? 1 : -1 }))}
    >
      {label}
      {sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
    </th>
  );

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>US shows</h1>
        <span style={{ color: "var(--muted)", fontSize: 13 }}>Updated {new Date(data.generated_at).toLocaleString()}</span>
      </div>

      <HealthBanner health={data.health} jobs={data.jobs} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, margin: "20px 0" }}>
        {tiles.map(([v, l]) => (
          <div key={l} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10, padding: "12px 14px" }}>
            <b style={{ display: "block", fontSize: 24, fontVariantNumeric: "tabular-nums" }}>{v}</b>
            <span style={{ color: "var(--muted)", fontSize: 12 }}>{l}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 12, color: "var(--muted)", fontSize: 14, flexWrap: "wrap" }}>
        <input
          type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter artist, venue or city"
          style={{ background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)", borderRadius: 8, padding: "7px 10px", font: "inherit", minWidth: 220 }}
        />
        <select
          value={state} onChange={(e) => setState(e.target.value)}
          style={{ background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)", borderRadius: 8, padding: "7px 10px", font: "inherit" }}
        >
          <option value="">All states</option>
          {states.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={faceOnly} onChange={(e) => setFaceOnly(e.target.checked)} /> Has face value
        </label>
        <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={aboveFace} onChange={(e) => setAboveFace(e.target.checked)} /> Reselling above face
        </label>
        <span>{rows.length} shows</span>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr>
              {header("date", "Date")}
              {header("artist", "Artist")}
              {header("venue", "Venue")}
              {header("status", "Primary", false, "Ticketmaster primary status: on sale, sold out (page), resale only (face value gone), not on sale yet")}
              {header("tm_face", "TM face", true, "Cheapest Standard (face value) ticket on Ticketmaster")}
              {header("tm_resale", "TM resale", true, "Cheapest Verified Resale ticket on Ticketmaster")}
              {header("sh_min", "StubHub", true)}
              {header("sg_min", "SeatGeek", true)}
              {header("best_resale", "Best resale", true, "Cheapest resale across Ticketmaster, StubHub and SeatGeek")}
              {header("resale_vs_face", "vs face", true, "Best resale relative to TM face value")}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.artist_slug}:${r.event_id}`}>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDate(r.date)}</td>
                <td style={td}>
                  <Link href={`/dashboard/artists/${r.artist_slug}`} style={{ color: "var(--fg)" }}>{r.artist_name}</Link>
                  <div style={{ color: "var(--muted)", fontSize: 11 }}>{fmtListeners(r.monthly_listeners)}</div>
                </td>
                <td style={td}>
                  {r.venue}
                  {r.is_ga && (
                    <span title={`${Math.round((r.ga_share ?? 0) * 100)}% of listings are general admission`}
                          style={{ marginLeft: 6, fontSize: 10, padding: "1px 5px", borderRadius: 4, border: "1px solid var(--accent)", color: "var(--accent)" }}>GA</span>
                  )}
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>{[r.city, r.state].filter(Boolean).join(", ")}</div>
                </td>
                <td style={{ ...td, whiteSpace: "nowrap", fontSize: 12, fontWeight: 600,
                             color: (STATUS_STYLE[r.primary_status ?? "unknown"] ?? STATUS_STYLE.unknown)[1] }}>
                  {(STATUS_STYLE[r.primary_status ?? "unknown"] ?? STATUS_STYLE.unknown)[0]}
                </td>
                <td style={num}>
                  {r.tm_status === "sold_out" ? (
                    <a href={r.urls.ticketmaster ?? undefined} target="_blank" rel="noreferrer"
                       style={{ color: "#ffb86b", fontWeight: 600, fontSize: 12, textTransform: "uppercase", letterSpacing: ".04em" }}
                       title="Ticketmaster says sold out (no face-value or resale tickets on TM)">Sold out</a>
                  ) : r.tm_face == null && r.tm_platinum != null
                    ? <Cell v={r.tm_platinum} sub="platinum" href={r.urls.ticketmaster} />
                    : <Cell v={r.tm_face} href={r.urls.ticketmaster} />}
                </td>
                <td style={num}><Cell v={r.tm_resale} href={r.urls.ticketmaster} hi={r.tm_resale != null && r.tm_resale === r.best_resale} sub={r.tm_listings ? `${r.tm_listings} listed` : undefined} /></td>
                <td style={num}><Cell v={r.sh_min} href={r.urls.stubhub} hi={r.sh_min != null && r.sh_min === r.best_resale} sub={r.sh_listings ? `${r.sh_listings} listed` : undefined} /></td>
                <td style={num}><Cell v={r.sg_min} href={r.urls.seatgeek} hi={r.sg_min != null && r.sg_min === r.best_resale} /></td>
                <td style={num}><Cell v={r.best_resale} /></td>
                <td style={{ ...num, color: r.resale_vs_face == null ? dim : r.resale_vs_face > 0 ? "#7ee787" : "#ff8a80" }}>
                  {pct(r.resale_vs_face)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p style={{ color: "var(--muted)", fontSize: 12, marginTop: 24 }}>
        Prices include fees and are the cheapest listing at scrape time. Ticketmaster events are the master list; StubHub and SeatGeek
        listings are matched to them by date and venue. Artists are the most-listened-to on Spotify with US shows on sale.
      </p>
    </>
  );
}
