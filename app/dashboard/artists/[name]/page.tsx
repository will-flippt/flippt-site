import Link from "next/link";

interface Event {
  id?: string;
  name?: string;
  date?: string;
  venue?: string;
  city?: string;
  state?: string;
  sources?: Array<{
    source: string;
    url?: string;
    min_price?: number;
    max_price?: number;
    currency?: string;
    availability?: string;
    listing_count?: number;
  }>;
}

interface ArtistSnapshot {
  artist_name: string;
  snapshot_date: string;
  schema_version: string;
  spotify_id?: string;
  ticketmaster_id?: string;
  seatgeek_slug?: string;
  stubhub_performer_id?: string;
  lastfm_name?: string;
  events_json?: string;
}

async function getArtist(name: string): Promise<ArtistSnapshot> {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_BASE_URL || ""}/api/artists/${encodeURIComponent(name)}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Artist not found");
  return res.json();
}

export default async function ArtistPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);

  let snapshot: ArtistSnapshot | null = null;
  let error: string | null = null;
  let events: Event[] = [];

  try {
    snapshot = await getArtist(name);
    if (snapshot.events_json) {
      try {
        const parsed = JSON.parse(snapshot.events_json);
        events = Array.isArray(parsed) ? parsed : parsed.events || [];
      } catch {
        events = [];
      }
    }
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  if (error || !snapshot) {
    return (
      <div style={{ padding: 48, textAlign: "center" }}>
        <h1 style={{ fontSize: 24, marginBottom: 16 }}>Artist not found</h1>
        <Link href="/dashboard" style={{ color: "var(--accent)" }}>
          ← Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        href="/dashboard"
        style={{ color: "var(--muted)", fontSize: 14, marginBottom: 24, display: "inline-block" }}
      >
        ← Back to artists
      </Link>

      <h1 style={{ fontSize: 32, fontWeight: 700, marginBottom: 8 }}>
        {snapshot.artist_name}
      </h1>
      <p style={{ color: "var(--muted)", marginBottom: 32 }}>
        Snapshot: {snapshot.snapshot_date || "N/A"} · Schema: {snapshot.schema_version}
      </p>

      {/* Identifiers */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 12,
          marginBottom: 40,
        }}
      >
        {[
          ["Spotify", snapshot.spotify_id],
          ["Ticketmaster", snapshot.ticketmaster_id],
          ["SeatGeek", snapshot.seatgeek_slug],
          ["StubHub", snapshot.stubhub_performer_id],
          ["Last.fm", snapshot.lastfm_name],
        ]
          .filter(([, val]) => val)
          .map(([label, val]) => (
            <div
              key={label}
              style={{
                padding: 12,
                background: "var(--card)",
                border: "1px solid var(--line)",
                borderRadius: 6,
              }}
            >
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
                {label}
              </div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{val}</div>
            </div>
          ))}
      </div>

      {/* Events */}
      <h2 style={{ fontSize: 22, fontWeight: 600, marginBottom: 16 }}>
        Upcoming Events ({events.length})
      </h2>

      {events.length === 0 ? (
        <div
          style={{
            padding: 32,
            textAlign: "center",
            background: "var(--card)",
            borderRadius: 8,
            border: "1px solid var(--line)",
          }}
        >
          <p style={{ color: "var(--muted)" }}>No events found in latest snapshot.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {events.map((event, idx) => (
            <div
              key={event.id || idx}
              style={{
                padding: 20,
                background: "var(--card)",
                border: "1px solid var(--line)",
                borderRadius: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
                    {event.name || "Untitled Event"}
                  </h3>
                  <p style={{ color: "var(--muted)", fontSize: 14 }}>
                    {event.date} · {event.venue}
                    {event.city && `, ${event.city}`}
                    {event.state && `, ${event.state}`}
                  </p>
                </div>
              </div>

              {event.sources && event.sources.length > 0 && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 8,
                    marginTop: 12,
                  }}
                >
                  {event.sources.map((source, sIdx) => (
                    <div
                      key={sIdx}
                      style={{
                        padding: 10,
                        background: "var(--bg)",
                        borderRadius: 4,
                        fontSize: 13,
                      }}
                    >
                      <div style={{ fontWeight: 600, marginBottom: 4, color: "var(--accent)" }}>
                        {source.source}
                      </div>
                      {source.min_price != null && (
                        <div style={{ color: "var(--muted)" }}>
                          ${source.min_price}
                          {source.max_price != null ? ` – $${source.max_price}` : ""}
                          {source.currency ? ` ${source.currency}` : ""}
                        </div>
                      )}
                      {source.availability && (
                        <div style={{ color: "var(--muted)", fontSize: 12 }}>
                          {source.availability}
                        </div>
                      )}
                      {source.listing_count != null && (
                        <div style={{ color: "var(--muted)", fontSize: 12 }}>
                          {source.listing_count} listings
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
