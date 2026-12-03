import type { Event } from "@/lib/s3";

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
};
const td: React.CSSProperties = { padding: 8, borderBottom: "1px solid var(--line)", verticalAlign: "top" };

export default function EventTable({ events }: { events: Event[] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12, fontVariantNumeric: "tabular-nums" }}>
      <thead>
        <tr>
          <th style={th}>Date</th>
          <th style={th}>Venue</th>
          <th style={th}>City</th>
          <th style={{ ...th, textAlign: "right" }}>Price</th>
          <th style={th}>Sources</th>
        </tr>
      </thead>
      <tbody>
        {events.map((e, i) => (
          <tr key={`${e.event_id}-${i}`}>
            <td style={td}>{fmtDate(e.event_date)}</td>
            <td style={td}>{e.venue}</td>
            <td style={td}>{[e.city, e.state].filter(Boolean).join(", ")}</td>
            <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap", color: e.min_price == null ? "#5c5c58" : undefined }}>
              {e.min_price == null ? (
                "no price"
              ) : (
                <b>
                  {fmtPrice(e.min_price)}
                  {e.max_price != null ? ` – ${fmtPrice(e.max_price)}` : ""}
                </b>
              )}
            </td>
            <td style={{ ...td, color: "var(--muted)", fontSize: 13 }}>
              {e.sources.map((s) => s.source).join(", ") || "—"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
