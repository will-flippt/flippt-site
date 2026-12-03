"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ArtistSnapshot } from "@/lib/s3";
import EventTable, { fmtPrice } from "./EventTable";

export default function DashboardPage() {
  const [artists, setArtists] = useState<ArtistSnapshot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pricedOnly, setPricedOnly] = useState(false);

  useEffect(() => {
    fetch("/api/artists", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || r.statusText);
        setArtists(body.artists);
      })
      .catch((e) => setError(String(e?.message || e)));
  }, []);

  const view = useMemo(() => {
    if (!artists) return [];
    const needle = q.trim().toLowerCase();
    return artists
      .map((a) => {
        const nameHit = a.artist_name.toLowerCase().includes(needle);
        const shown = a.events.filter(
          (e) =>
            (!pricedOnly || e.min_price != null) &&
            (!needle || nameHit || `${e.venue} ${e.city} ${e.state}`.toLowerCase().includes(needle))
        );
        const prices = a.events.map((e) => e.min_price).filter((p): p is number => p != null);
        return { ...a, shown, pricedCount: prices.length, from: prices.length ? Math.min(...prices) : null };
      })
      .filter((a) => a.shown.length || (!pricedOnly && !needle))
      .sort((x, y) => y.pricedCount - x.pricedCount || y.events.length - x.events.length);
  }, [artists, q, pricedOnly]);

  if (error) {
    return (
      <div style={{ padding: 16, background: "#2a1a1a", border: "1px solid #5a2a2a", borderRadius: 6, color: "#ff6b6b" }}>
        Error loading /api/artists: {error}
      </div>
    );
  }
  if (!artists) return <p style={{ color: "var(--muted)" }}>Loading artists from S3…</p>;

  const all = artists.flatMap((a) => a.events);
  const priced = all.filter((e) => e.min_price != null);
  const latest = artists.map((a) => a.scraped_at).sort().pop();
  const tiles: [string | number, string][] = [
    [artists.length, "Artists tracked"],
    [all.length, "Events found"],
    [priced.length, "Events with prices"],
    [priced.length ? fmtPrice(priced.reduce((s, e) => s + e.min_price!, 0) / priced.length) : "—", "Avg. min price"],
  ];

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>Artists</h1>
        <span style={{ color: "var(--muted)", fontSize: 13 }}>
          {latest ? `Latest scrape ${new Date(latest).toLocaleString()}` : ""}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, margin: "24px 0" }}>
        {tiles.map(([v, l]) => (
          <div key={l} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10, padding: "14px 16px" }}>
            <b style={{ display: "block", fontSize: 26, fontVariantNumeric: "tabular-nums" }}>{v}</b>
            <span style={{ color: "var(--muted)", fontSize: 13 }}>{l}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16, color: "var(--muted)", fontSize: 14, flexWrap: "wrap" }}>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter artist, venue or city"
          style={{ background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)", borderRadius: 8, padding: "7px 10px", font: "inherit", minWidth: 220 }}
        />
        <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={pricedOnly} onChange={(e) => setPricedOnly(e.target.checked)} /> Priced events only
        </label>
      </div>

      {view.map((a) => (
        <section key={a.slug} style={{ borderTop: "1px solid var(--line)", padding: "20px 0" }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
            <Link href={`/dashboard/artists/${a.slug}`} style={{ color: "var(--fg)", textTransform: "capitalize" }}>
              {a.artist_name}
            </Link>
            {a.from != null && <span style={{ color: "var(--accent)", fontSize: 14 }}>from {fmtPrice(a.from)}</span>}
            <small style={{ color: "var(--muted)", fontWeight: 400, fontSize: 13 }}>
              {a.events.length} events · {a.pricedCount} priced · snapshot {a.snapshot_date}
            </small>
          </h2>
          {a.shown.length ? (
            <EventTable events={a.shown} />
          ) : (
            <p style={{ color: "var(--muted)", marginTop: 8 }}>No upcoming events found.</p>
          )}
        </section>
      ))}

      <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 32 }}>
        Live from S3 via /api/artists. Prices are the lowest listed price across sources at scrape time. Artist matching is
        early, so some events may belong to similarly named acts.
      </p>
    </>
  );
}
