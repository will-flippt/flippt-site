"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { Bucket, Run, RunExample, RunsResponse } from "@/lib/s3";
import "../dashboard.css";
import "./runs.css";

/** Each hourly run's report (flippt-data run_report.py): what it checked, what came back, what it spent,
 *  and examples from the problem buckets, artists on our list first. Days are UTC, like the job. */

const STATUS: [string, string][] = [
  ["on_sale", "On sale"],
  ["unknown", "Unknown"],
  ["resale_only", "Resale only"],
  ["sold_out", "Sold out"],
  ["failed", "Failed"],
];
const STATUS_HELP: Record<string, string> = {
  on_sale: "face value on sale",
  unknown: "page loaded, couldn't tell",
  resale_only: "face value gone, resale listed",
  sold_out: "page says sold out",
  failed: "no page to read",
};
const STUBHUB: [string, string][] = [
  ["price", "A StubHub price"],
  ["none", "No StubHub event (likely no resale)"],
  ["no_price", "Event found, no price read"],
  ["no_match", "Couldn't check (out of searches)"],
];
const BUCKETS: [Bucket, string][] = [["unknown", "Unknown"], ["failed", "Failed"], ["no_stubhub", "No StubHub price"]];
const LIST: Record<string, string> = { list: "On our list", sample: "Test sample", live: "Fringe artist sample" };

const n = (x: number) => x.toLocaleString();
const day = (iso: string) => iso.slice(0, 10);
const hhmm = (iso: string) => iso.slice(11, 16);
const other = (r: Run) => Object.entries(r.status).filter(([k]) => !STATUS.some(([s]) => s === k));
const otherSum = (r: Run) => other(r).reduce((a, [, v]) => a + v, 0);

function add(runs: Run[]) {
  const t = { checks: 0, status: {} as Record<string, number>, other: 0, sh: {} as Record<string, number>, attempts: 0, credits: 0, sellouts: 0 };
  for (const r of runs) {
    t.checks += r.checks;
    for (const [k] of STATUS) t.status[k] = (t.status[k] ?? 0) + (r.status[k] ?? 0);
    t.other += otherSum(r);
    t.attempts += r.stubhub.attempts;
    for (const [k] of STUBHUB) t.sh[k] = (t.sh[k] ?? 0) + (r.stubhub.result[k] ?? 0);
    t.credits += r.credits.run;
    t.sellouts += r.new_sellouts;
  }
  return t;
}

function Example({ e }: { e: RunExample }) {
  const off = e.list !== "list";
  return (
    <li className={off ? "off" : ""}>
      <b>{e.name ?? "?"}</b> @ {e.venue ?? "?"}, {e.date ?? "?"}
      <div className="meta">
        <span className={`pill ${off ? "" : "info"}`}>{LIST[e.list] ?? e.list}{off ? " · low priority" : ""}</span>
        {(e.group || e.check) && <span className="pill">{[e.group, e.check].filter(Boolean).join(", ")}</span>}
        {e.status && <span className="pill">this check: {e.status.replace("_", " ")}</span>}
      </div>
      <div className="why">{e.why}</div>
      <div className="links">
        {e.url && <a href={e.url} target="_blank" rel="noreferrer">{e.site === "seller" ? "Seller page" : "Ticket page"}</a>}
        {e.stubhub_url && <a href={e.stubhub_url} target="_blank" rel="noreferrer">StubHub</a>}
      </div>
    </li>
  );
}

function Detail({ r }: { r: Run }) {
  return (
    <div className="detail">
      <p className="muted">
        Watching {n(r.watching.shows)} shows, {n(r.watching.seen_sold_out)} seen sold out so far · first seen sold out this run: {n(r.new_sellouts)} ·
        StubHub read because sold out now {n(r.stubhub.because.sold_now)}, because the face read was unknown {n(r.stubhub.because.unknown)}
      </p>
      <table className="small">
        <thead><tr><th>Group</th><th>Check</th><th className="num">Checks</th></tr></thead>
        <tbody>
          {r.groups.map((g) => <tr key={g.group + g.check}><td>{g.group}</td><td>{g.check}</td><td className="num">{n(g.checks)}</td></tr>)}
        </tbody>
      </table>
      {BUCKETS.map(([k, label]) => {
        const reasons = r.reasons[k] ?? [];
        const total = reasons.reduce((a, [, v]) => a + v, 0);
        return (
          <section key={k}>
            <h3>{label} <span className="muted">{n(total)}{total ? ` · ${n(r.on_list?.[k] ?? 0)} on our list` : ""}</span></h3>
            {total === 0 ? <p className="muted">None this run.</p> : (
              <>
                <ul className="reasons">
                  {reasons.map(([why, v]) => <li key={why}><span>{why}</span><b>{n(v)}</b></li>)}
                </ul>
                <ul className="examples">{(r.examples[k] ?? []).map((e, i) => <Example key={i} e={e} />)}</ul>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function RunsPage() {
  const [data, setData] = useState<RunsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/runs", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return window.location.assign("/login");
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || r.statusText);
        setData(body);
        setOpen(body.runs[0]?.started ?? null); // the latest run, opened
      })
      .catch((e) => setError(String(e?.message || e)));
  }, []);

  const days = useMemo(() => [...new Set((data?.runs ?? []).map((r) => day(r.started)))], [data]);
  const d = pick ?? days[0];
  const runs = useMemo(() => (data?.runs ?? []).filter((r) => day(r.started) === d), [data, d]);
  const t = useMemo(() => add(runs), [runs]);

  if (error) return <div className="alert">Couldn&apos;t load runs: {error}</div>;
  if (!data) return <p className="muted">Loading runs…</p>;
  if (!runs.length) return <p className="muted">No runs saved yet.</p>;

  const last = runs[0];
  return (
    <>
      <div className="top">
        <h1>Runs</h1>
        <span className="muted">Last run {hhmm(data.runs[0].started)} UTC, {day(data.runs[0].started)}</span>
      </div>

      <div className="tabs" role="tablist">
        {days.map((x) => (
          <button key={x} role="tab" aria-selected={x === d} onClick={() => setPick(x)}>
            {new Date(x + "T00:00:00Z").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}
          </button>
        ))}
      </div>

      <div className="tiles">
        <div><span>Checks</span><b>{n(t.checks)}</b><small>{runs.length} runs</small></div>
        <div><span>Credits used</span><b>{n(last.credits.today)}</b><small>of {n(last.credits.cap)} today</small></div>
        <div><span>Waiting for credits</span><b>{n(last.credits.waiting)}</b><small>after the {hhmm(last.started)} run</small></div>
        <div><span>First seen sold out</span><b>{n(t.sellouts)}</b><small>shows</small></div>
      </div>

      <div className="split">
        <table>
          <caption>Checks by result (adds up)</caption>
          <tbody>
            {STATUS.map(([k, label]) => <tr key={k}><td>{label} <span className="muted">{STATUS_HELP[k]}</span></td><td className="num">{n(t.status[k] ?? 0)}</td></tr>)}
            {t.other > 0 && <tr><td>Other <span className="muted">VIP only, presale, queue</span></td><td className="num">{n(t.other)}</td></tr>}
            <tr className="total"><td>Total</td><td className="num">{n(t.checks)}</td></tr>
          </tbody>
        </table>
        <table>
          <caption>StubHub reads (adds up)</caption>
          <tbody>
            {STUBHUB.map(([k, label]) => <tr key={k}><td>{label}</td><td className="num">{n(t.sh[k] ?? 0)}</td></tr>)}
            <tr className="total"><td>Total</td><td className="num">{n(t.attempts)}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="scroll">
        <table className="runs">
          <caption>Each run (UTC) · click a run for its reasons and examples</caption>
          <thead>
            <tr>
              <th>Run</th><th className="num">Checks</th>
              {STATUS.map(([k, label]) => <th key={k} className="num">{label}</th>)}
              <th className="num">Other</th><th className="num">StubHub price / tried</th><th className="num">Credits</th><th className="num">Waiting</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <Fragment key={r.started}>
                <tr className={`run ${open === r.started ? "open" : ""}`} onClick={() => setOpen(open === r.started ? null : r.started)} aria-expanded={open === r.started}>
                  <td>{open === r.started ? "▾" : "▸"} {hhmm(r.started)}</td>
                  <td className="num">{n(r.checks)}</td>
                  {STATUS.map(([k]) => <td key={k} className="num">{n(r.status[k] ?? 0)}</td>)}
                  <td className="num" title={other(r).map(([k, v]) => `${k} ${v}`).join(", ")}>{n(otherSum(r))}</td>
                  <td className="num">{n(r.stubhub.result.price ?? 0)} / {n(r.stubhub.attempts)}</td>
                  <td className="num">{n(r.credits.run)}</td>
                  <td className="num">{n(r.credits.waiting)}</td>
                </tr>
                {open === r.started && <tr><td colSpan={STATUS.length + 6}><Detail r={r} /></td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <p className="note">
        Written by every hourly run. Examples are picked at random from each problem bucket, artists on our Spotify list first;
        test-sample and fringe-sample examples are low priority. Off-list shows we don&apos;t watch never get checked, so they aren&apos;t here.
      </p>
    </>
  );
}
