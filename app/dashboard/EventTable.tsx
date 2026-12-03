import type { Event, SourceData } from "@/lib/s3";

export const fmtPrice = (n: number | null | undefined) =>
  n == null ? "—" : `$${Math.round(n).toLocaleString()}`;

export const fmtDate = (d: string) =>
  d
    ? new Date(d + "T00:00:00").toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

const th: React.CSSProperties = {
  textAlign: "left",
  color: "var(--muted)",
  fontWeight: 500,
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: ".04em",
  padding: "6px 8px",
  borderBottom: "1px solid var(--line)",
  whiteSpace: "nowrap",
};
const td: React.CSSProperties = { padding: 8, borderBottom: "1px solid var(--line)", verticalAlign: "top" };
const num: React.CSSProperties = { ...td, textAlign: "right", whiteSpace: "nowrap" };
const dim = "#5c5c58";

type Tier = { min_price?: number; listing_count?: number };
const tier = (s: SourceData | undefined, name: string) =>
  (s?.price_tiers as Record<string, Tier> | undefined)?.[name]?.min_price ?? null;

function Price({ value, sub, href, best }: { value: number | null; sub?: string; href?: string; best?: boolean }) {
  if (value == null) return <span style={{ color: dim }}>—</span>;
  const body = (
    <>
      <b style={{ color: best ? "var(--accent)" : undefined }}>{fmtPrice(value)}</b>
      {sub && <div style={{ color: "var(--muted)", fontSize: 11 }}>{sub}</div>}
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
      {body}
    </a>
  ) : (
    body
  );
}

/**
 * One row per Ticketmaster event, one column per source.
 * TM face = cheapest Standard (primary) ticket; Platinum = TM dynamic-priced primary;
 * resale columns are the cheapest resale listing on each marketplace. Cheapest resale is highlighted.
 */
export default function EventTable({ events }: { events: Event[] }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12, fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr>
            <th style={th}>Date</th>
            <th style={th}>Venue</th>
            <th style={{ ...th, textAlign: "right" }}>TM face</th>
            <th style={{ ...th, textAlign: "right" }}>TM resale</th>
            <th style={{ ...th, textAlign: "right" }}>StubHub</th>
            <th style={{ ...th, textAlign: "right" }}>SeatGeek</th>
            <th style={{ ...th, textAlign: "right" }} title="Cheapest resale vs TM face value">Resale vs face</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e, i) => {
            const by = Object.fromEntries(e.sources.map((s) => [s.source, s])) as Record<string, SourceData>;
            const tm = by.ticketmaster, sh = by.stubhub, sg = by.seatgeek;
            const face = tier(tm, "primary") ?? tier(tm, "platinum");
            const faceLabel = tier(tm, "primary") != null ? undefined : tier(tm, "platinum") != null ? "platinum" : undefined;
            const tmResale = tier(tm, "resale");
            const shMin = sh?.min_price ?? null;
            const sgMin = sg?.min_price ?? null;
            const resale = [tmResale, shMin, sgMin].filter((p): p is number => p != null);
            const bestResale = resale.length ? Math.min(...resale) : null;
            const spread = face != null && bestResale != null ? (bestResale - face) / face : null;
            const url = (s?: SourceData) => (s as { raw_data?: { url?: string } } | undefined)?.raw_data?.url;
            return (
              <tr key={`${e.event_id}-${i}`}>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDate(e.event_date)}</td>
                <td style={td}>
                  {e.venue}
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>{[e.city, e.state].filter(Boolean).join(", ")}</div>
                </td>
                <td style={num}>
                  <Price value={face} sub={faceLabel} href={url(tm)} />
                </td>
                <td style={num}>
                  <Price value={tmResale} href={url(tm)} best={tmResale != null && tmResale === bestResale}
                    sub={tm?.listing_count ? `${tm.listing_count} listed` : undefined} />
                </td>
                <td style={num}>
                  <Price value={shMin} href={url(sh)} best={shMin != null && shMin === bestResale}
                    sub={sh?.listing_count ? `${sh.listing_count} listed` : undefined} />
                </td>
                <td style={num}>
                  <Price value={sgMin} href={url(sg)} best={sgMin != null && sgMin === bestResale} />
                </td>
                <td style={{ ...num, color: spread == null ? dim : spread >= 0 ? "#7ee787" : "#ff8a80" }}>
                  {spread == null ? "—" : `${spread >= 0 ? "+" : ""}${Math.round(spread * 100)}%`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
