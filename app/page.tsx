import Link from "next/link";

// Flippt landing page
export default function Home() {
  return (
    <>
      <main
        style={{
          maxWidth: 640,
          width: "100%",
          margin: "auto",
          padding: "96px 24px 64px",
        }}
      >
        <div
          style={{
            fontWeight: 800,
            fontSize: 22,
            letterSpacing: "-0.02em",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: 3,
              background: "var(--accent)",
              display: "inline-block",
            }}
          />
          Flippt
        </div>
        <h1
          style={{
            fontSize: "clamp(34px, 6vw, 52px)",
            lineHeight: 1.08,
            letterSpacing: "-0.03em",
            margin: "56px 0 20px",
            fontWeight: 750,
          }}
        >
          Market data for <span style={{ color: "var(--accent)" }}>live music</span>.
        </h1>
        <p style={{ color: "var(--muted)", fontSize: 19, maxWidth: "34em" }}>
          Flippt tracks artist popularity and concert ticket markets every day,
          to see how demand for a show builds before tickets sell out.
        </p>
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: "48px 0 0",
            borderTop: "1px solid var(--line)",
          }}
        >
          {[
            ["Popularity", "Daily chart and listener data across major markets."],
            ["Primary sales", "Event status, on-sale and presale dates, face-value ranges."],
            ["Resale", "Daily secondary-market prices and listing counts."],
          ].map(([title, desc]) => (
            <li
              key={title}
              style={{
                padding: "18px 0",
                borderBottom: "1px solid var(--line)",
                display: "grid",
                gridTemplateColumns: "140px 1fr",
                gap: 16,
              }}
            >
              <b style={{ fontWeight: 600 }}>{title}</b>
              <span style={{ color: "var(--muted)" }}>{desc}</span>
            </li>
          ))}
        </ul>
        <div style={{ marginTop: 48 }}>
          <Link
            href="/dashboard"
            style={{
              display: "inline-block",
              padding: "12px 28px",
              background: "var(--accent)",
              color: "#111",
              fontWeight: 700,
              borderRadius: 6,
              fontSize: 15,
            }}
          >
            View Dashboard →
          </Link>
        </div>
      </main>
      <footer
        style={{
          maxWidth: 640,
          width: "100%",
          margin: "0 auto",
          padding: "24px 24px 32px",
          color: "var(--muted)",
          fontSize: 14,
        }}
      >
        © 2026 Flippt
      </footer>
    </>
  );
}
