import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "../login/actions";
import { isLoggedIn } from "@/lib/auth";
import { Mark } from "../_home/Mark";
import "./shell.css";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isLoggedIn())) redirect("/login");
  return (
    <div className="shell">
      <header className="shell-top">
        <Link href="/" className="shell-brand">
          <Mark size={30} className="shell-logo" />
          FLIPPT
        </Link>
        <nav className="shell-nav">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/dashboard/usage">Usage</Link>
          <Link href="/dashboard/pipeline">Pipeline</Link>
          <Link href="/dashboard/runs">Runs</Link>
          <form action={logout}>
            <button>Log out</button>
          </form>
        </nav>
      </header>
      <main className="shell-main">{children}</main>
    </div>
  );
}
