import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isLoggedIn, loginConfigured } from "@/lib/auth";
import { login } from "./actions";
import { Mark } from "../_home/Mark";
import "./login.css";

export const metadata: Metadata = { title: "Log in · Flippt", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  if (await isLoggedIn()) redirect("/dashboard");
  const { wrong } = await searchParams;
  return (
    <main className="login">
      <form action={login}>
        <h1><Mark size={30} />FLIPPT</h1>
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        <button>Log in</button>
        {!loginConfigured() ? <p role="alert">No password has been set up yet.</p>
          : wrong && <p role="alert">Wrong password.</p>}
      </form>
    </main>
  );
}
