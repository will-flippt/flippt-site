"use client";

import { useEffect, useMemo, useState } from "react";
import type { Show, ShowsResponse, Stage } from "@/lib/s3";
import { PriceChart, Spark } from "./PriceChart";
import "./dashboard.css";

const HOUR = 36e5, DAY = 864e5, PAGE = 25;
type Tab = Stage | "ga" | "watch";
const TABS: [Tab, string][] = [["face", "Face value available"], ["soon", "On sale soon"], ["sold_out", "Sold out"],
  ["watch", "Sold out on our watch"], ["ga", "GA only"]];
const inTab = (s: Show, t: Tab) =>
  t === "ga" ? s.ga_venue === true : t === "watch" ? s.sold_on_watch != null : s.stage === t;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
type Sort = "heat" | "start" | "onsale" | "sold";

const money = (n: number | null) => (n == null ? "–" : `$${Math.round(n).toLocaleString()}`);
const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? "" : "s"}`;
const until = (iso: string, now: number) => {
  const left = new Date(iso).getTime() - now;
  if (left <= 0) return "now";
  if (left < HOUR) return "in under an hour";
  if (left < 2 * DAY) return `in ${plural(Math.round(left / HOUR), "hour")}`;
  return `in ${plural(Math.round(left / DAY), "day")}`;
};
const ago = (iso: string, now: number) => {
  const h = (now - new Date(iso).getTime()) / HOUR;
  return h < 1 ? "just now" : h < 48 ? `${plural(Math.round(h), "hour")} ago` : `${plural(Math.round(h / 24), "day")} ago`;
};
// The public on-sale, once it's passed; blank when we don't know it.
const wentOnSale = (s: Show, now: number) =>
  s.onsale && new Date(s.onsale).getTime() <= now
    ? new Date(s.onsale).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
    : "";
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });

function Fact({ label, main, sub }: { label: string; main: string; sub?: string }) {
  return (
    <div className="fact">
      <span>{label}</span>
      <b>{main}</b>
      {sub && <small>{sub}</small>}
    </div>
  );
}

// The ticket link's site by name: "Ticketmaster", not "Tickets"
const SELLERS: [RegExp, string][] = [[/ticketmaster\./, "Ticketmaster"], [/ticketweb\./, "TicketWeb"], [/axs\.com/, "AXS"],
  [/etix\.com/, "Etix"], [/seetickets\./, "See Tickets"], [/eventbrite\./, "Eventbrite"], [/dice\.fm/, "DICE"]];
const seller = (url: string) => {
  const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
  return SELLERS.find(([re]) => re.test(host))?.[1] ?? (host.replace(/^www\./, "") || "Tickets");
};

const showDate = (d: string) =>
  new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

function Heat({ v }: { v: number | null }) {
  if (v == null) return <div className="heat none"><b>–</b><span>No heat yet</span></div>;
  const label = v >= 60 ? "Hot" : v >= 30 ? "Warm" : "Cold";
  return (
    <div className={`heat ${label.toLowerCase()}`} role="meter" aria-label="Heat" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <b>{v}</b>
      <div className="bar"><i style={{ width: `${Math.max(v, 3)}%` }} /></div>
      <span>{label}</span>
    </div>
  );
}

function Status({ s, now }: { s: Show; now: number }) {
  const soon = s.onsale ? new Date(s.onsale).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  return (
    <div className="pills">
      {s.stage === "face" && <span className="pill good">● Face value available</span>}
      {s.stage === "soon" && s.onsale && <span className="pill info" title={soon}>◷ On sale {until(s.onsale, now)}</span>}
      {s.stage === "sold_out" && <span className="pill warn">✕ {s.confirmed ? "Sold out" : "Likely sold out"}</span>}
      {s.stage !== "soon" && <span className="pill">{s.resale != null ? "On resale" : "No resale seen yet"}</span>}
      <span className="pill">Show {until(s.start, now)}</span>
      {s.ga_venue ? <span className="pill">All-GA venue</span> : s.ga && <span className="pill">GA</span>}
      {s.sold_on_watch && (
        <span className="pill warn" title="We saw face-value tickets on sale, then saw them gone">
          Face {money(s.sold_on_watch.face_last)} on {day(s.sold_on_watch.face_last_seen)} → sold out by {day(s.sold_on_watch.sold_out_seen)}
        </span>
      )}
      {s.list && s.list !== "list" && <span className="pill">{s.list === "live" ? "Fringe sample" : "Off-list sample"}</span>}
    </div>
  );
}

function Card({ s, now }: { s: Show; now: number }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="card">
      <button className="row" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Heat v={s.heat} />
        <div className="who">
          <h2>{s.artist}</h2>
          <p>{s.venue}{s.city ? `, ${s.city}` : ""}{s.state ? `, ${s.state}` : ""}</p>
          <p>{showDate(s.date)}{wentOnSale(s, now) && ` · went on sale ${wentOnSale(s, now)}`}{s.checked_at && ` · checked ${ago(s.checked_at, now)}`}</p>
          <Status s={s} now={now} />
        </div>
        {s.stage !== "soon" && (
          <div className="nums">
            <div><span>Face</span><b>{money(s.face)}</b></div>
            <div><span>Resale</span><b>{money(s.resale)}</b></div>
            <div><span>Difference</span>
              <b className={s.premium == null ? "" : s.premium > 0 ? "up" : "down"}>
                {s.premium == null ? "–" : `${s.premium > 0 ? "+" : ""}${Math.round(s.premium * 100)}%`}
              </b>
            </div>
          </div>
        )}
        {s.stage !== "soon" && <div className="spark"><Spark show={s} /></div>}
      </button>
      {open && (
        <div className="more">
          {s.name !== s.artist && <h3 className="tour">{s.name}</h3>}
          <div className="facts">
            <Fact label={s.onsale && new Date(s.onsale).getTime() > now ? "Goes on sale" : "Went on sale"}
                  main={s.onsale ? longDate(s.onsale) : "Unknown"} sub={s.onsale ? clock(s.onsale) : "not announced to us"} />
            <Fact label="Show" main={longDate(s.start)} sub={`${clock(s.start)} · ${until(s.start, now)}`} />
            <Fact label="Venue" main={s.venue} sub={[s.city, s.state].filter(Boolean).join(", ") + (s.ga_venue ? " · all-GA venue" : s.ga ? " · GA" : "")} />
            <Fact label="Last checked" main={s.checked_at ? ago(s.checked_at, now) : "Not yet"} sub={plural(s.readings, "reading")} />
          </div>
          {s.why.length > 0 && (
            <section>
              <h4>Signals</h4>
              <ul className="signals">
                {s.why.map((w) => {
                  const dir = /\b(up|above|rising|sold out)\b/i.test(w) ? "up" : /\b(down|below|falling)\b/i.test(w) ? "down" : "flat";
                  // green = good for a flip: prices up, or fewer resale listings (supply drying up)
                  const good = dir !== "flat" && (/listings/i.test(w) ? dir === "down" : dir === "up");
                  return <li key={w} className={dir === "flat" ? "" : good ? "good" : "bad"}><i aria-hidden>{dir === "up" ? "▲" : dir === "down" ? "▼" : "•"}</i>{w}</li>;
                })}
              </ul>
            </section>
          )}
          <section>
            <h4>Prices</h4>
            <PriceChart show={s} />
          </section>
          {(s.url || s.stubhub_url) && (
            <div className="links">
              {s.url && <a className="btn" href={s.url} target="_blank" rel="noreferrer">{seller(s.url)} ↗</a>}
              {s.stubhub_url && <a className="btn" href={s.stubhub_url} target="_blank" rel="noreferrer">StubHub ↗</a>}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<ShowsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("face");
  const [q, setQ] = useState("");
  const [sorts, setSorts] = useState<Record<Tab, Sort>>({ face: "heat", soon: "onsale", sold_out: "heat", watch: "sold", ga: "heat" });
  const [limit, setLimit] = useState(PAGE);
  const [now, setNow] = useState(0);
  const sort = sorts[tab];

  useEffect(() => {
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    fetch("/api/shows", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return window.location.assign("/login"); // session ran out
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || r.statusText);
        setData(body);
      })
      .catch((e) => setError(String(e?.message || e)));
    return () => clearInterval(tick);
  }, []);

  const live = useMemo(() => {
    const t = Math.floor(now / 60_000) * 60_000;
    // the file is rebuilt hourly: drop shows that have started, and on-sales that have happened, since
    return (data?.shows ?? []).filter((s) => new Date(s.start).getTime() > t && (s.stage !== "soon" || !s.onsale || new Date(s.onsale).getTime() > t));
  }, [data, now]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return live
      .filter((s) => inTab(s, tab) && (!needle || `${s.artist} ${s.name} ${s.venue} ${s.city} ${s.state}`.toLowerCase().includes(needle)))
      .sort((a, b) => {
        const byHeat = (b.heat ?? -1) - (a.heat ?? -1);
        if (sort === "start") return a.start.localeCompare(b.start);
        if (sort === "sold") return (b.sold_on_watch?.sold_out_seen ?? "").localeCompare(a.sold_on_watch?.sold_out_seen ?? "");
        if (sort === "onsale") return (a.onsale ?? "").localeCompare(b.onsale ?? "") || byHeat || (b.listeners ?? 0) - (a.listeners ?? 0);
        return byHeat || a.start.localeCompare(b.start);
      });
  }, [live, tab, q, sort]);

  if (error) return <div className="alert">Couldn&apos;t load shows: {error}</div>;
  if (!data) return <p className="muted">Loading shows…</p>;

  const age = (now - new Date(data.generated_at).getTime()) / HOUR;
  const problem = age > 3 ? `Show data hasn't updated for ${Math.round(age)} hours.`
    : !data.jobs || (now - new Date(data.jobs.checked_at).getTime()) / HOUR > 3 ? "The job monitor isn't reporting. The worker may be down."
    : data.jobs.problems.length ? `${data.jobs.problems.join("; ")}.` : null;

  return (
    <>
      <div className="top">
        <h1>Shows</h1>
        <span className="muted">Updated {ago(data.generated_at, now)}</span>
      </div>
      {problem && <div className="alert">⚠ {problem}</div>}

      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setLimit(PAGE); }}>
            {label} <span>{live.filter((s) => inTab(s, k)).length}</span>
          </button>
        ))}
      </div>

      <div className="filters">
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Search artist, venue or city" aria-label="Search" />
        <select value={sort} onChange={(e) => setSorts({ ...sorts, [tab]: e.target.value as Sort })} aria-label="Sort">
          <option value="heat">Hottest first</option>
          {tab === "soon" && <option value="onsale">On sale soonest</option>}
          {tab === "watch" && <option value="sold">Sold out most recently</option>}
          <option value="start">Show date</option>
        </select>
      </div>

      {rows.slice(0, limit).map((s) => <Card key={s.id} s={s} now={now} />)}
      {!rows.length && <p className="muted">No shows match.</p>}
      {rows.length > limit && <button className="load" onClick={() => setLimit(limit + PAGE)}>Show more ({rows.length - limit} left)</button>}

      <p className="note">
        Heat is a rule of thumb, not a prediction yet: mostly how far resale sits above face, plus whether resale prices are rising and
        listings shrinking. For sold-out shows it&apos;s only those last two. Prices are the cheapest ticket we saw, before selling fees.
        GA only: shows at venues that are all standing room, like the 9:30 Club, where at least 95% of every ticket listing we&apos;ve
        seen there, on any show, is general admission. Venues we&apos;ve seen too few listings at aren&apos;t included.
        Sold out on our watch: shows we saw with face-value tickets on sale and later saw sold out. Shows that already
        happened drop off.
      </p>
    </>
  );
}
