import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "../login/actions";
import { isLoggedIn } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isLoggedIn())) redirect("/login");
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          borderBottom: "1px solid var(--line)",
          padding: "16px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Link
          href="/"
          style={{
            fontWeight: 800,
            fontSize: 20,
            letterSpacing: "-0.02em",
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "var(--fg)",
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              background: "var(--accent)",
              display: "inline-block",
            }}
          />
          Flippt
        </Link>
        <nav style={{ display: "flex", gap: 24, fontSize: 14 }}>
          <Link href="/dashboard" style={{ color: "var(--muted)" }}>
            Dashboard
          </Link>
          <Link href="/dashboard/runs" style={{ color: "var(--muted)" }}>
            Runs
          </Link>
          <form action={logout}>
            <button style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "var(--muted)", cursor: "pointer" }}>
              Log out
            </button>
          </form>
        </nav>
      </header>
      <main style={{ flex: 1, padding: "32px 24px", maxWidth: 1200, width: "100%", margin: "0 auto" }}>
        {children}
      </main>
    </div>
  );
}
