import Link from "next/link";

async function getArtists() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ""}/api/artists`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch artists");
  return res.json();
}

export default async function DashboardPage() {
  let artists: { name: string; latest_snapshot: string | null }[] = [];
  let error: string | null = null;

  try {
    const data = await getArtists();
    artists = data.artists || [];
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  return (
    <>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>
        Artists
      </h1>
      <p style={{ color: "var(--muted)", marginBottom: 32 }}>
        Tracked artists with active tour data
      </p>

      {error && (
        <div
          style={{
            padding: 16,
            background: "#2a1a1a",
            border: "1px solid #5a2a2a",
            borderRadius: 6,
            color: "#ff6b6b",
            marginBottom: 24,
          }}
        >
          Error loading artists: {error}
        </div>
      )}

      {artists.length === 0 && !error && (
        <div
          style={{
            padding: 48,
            textAlign: "center",
            background: "var(--card)",
            borderRadius: 8,
            border: "1px solid var(--line)",
          }}
        >
          <p style={{ color: "var(--muted)", marginBottom: 16 }}>
            No artists found in S3 bucket.
          </p>
          <p style={{ color: "var(--muted)", fontSize: 14 }}>
            Run the flippt-data pipeline to populate artist snapshots.
          </p>
        </div>
      )}

      {artists.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: 16,
          }}
        >
          {artists.map((artist) => (
            <Link
              key={artist.name}
              href={`/dashboard/artists/${encodeURIComponent(artist.name)}`}
              style={{
                padding: 20,
                background: "var(--card)",
                border: "1px solid var(--line)",
                borderRadius: 8,
                textDecoration: "none",
                color: "var(--fg)",
                transition: "border-color 0.15s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "var(--accent)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "var(--line)";
              }}
            >
              <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
                {artist.name}
              </h3>
              <p style={{ color: "var(--muted)", fontSize: 14 }}>
                {artist.latest_snapshot
                  ? `Last updated: ${artist.latest_snapshot}`
                  : "No snapshots yet"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
