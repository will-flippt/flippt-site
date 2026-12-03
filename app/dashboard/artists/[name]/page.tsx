"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ArtistSnapshot } from "@/lib/s3";
import EventTable, { fmtPrice } from "../../EventTable";

export default function ArtistPage() {
  const { name } = useParams<{ name: string }>();
  const [snap, setSnap] = useState<ArtistSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/artists/${encodeURIComponent(name)}`, { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || r.statusText);
        setSnap(body);
      })
      .catch((e) => setError(String(e?.message || e)));
  }, [name]);

  const back = (
    <Link href="/dashboard" style={{ color: "var(--muted)", fontSize: 14, marginBottom: 24, display: "inline-block" }}>
      ← Back to artists
    </Link>
  );

  if (error) return <>{back}<p style={{ color: "#ff6b6b" }}>Error: {error}</p></>;
  if (!snap) return <>{back}<p style={{ color: "var(--muted)" }}>Loading…</p></>;

  const prices = snap.events.map((e) => e.min_price).filter((p): p is number => p != null);
  const ids = Object.entries(snap.ids).filter(([, v]) => v);

  return (
    <>
      {back}
      <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 8, textTransform: "capitalize" }}>{snap.artist_name}</h1>
      <p style={{ color: "var(--muted)", marginBottom: 24 }}>
        Snapshot {snap.snapshot_date} · scraped {new Date(snap.scraped_at).toLocaleString()} · {snap.events.length} events ·{" "}
        {prices.length} priced{prices.length ? ` · from ${fmtPrice(Math.min(...prices))}` : ""}
      </p>

      {ids.length > 0 && (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 32 }}>
          {ids.map(([label, val]) => (
            <div key={label} style={{ padding: "8px 12px", background: "var(--card)", border: "1px solid var(--line)", borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>{label}</div>
              <div style={{ fontSize: 14 }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {snap.events.length ? (
        <EventTable events={snap.events} />
      ) : (
        <p style={{ color: "var(--muted)" }}>No events in latest snapshot.</p>
      )}
    </>
  );
}
