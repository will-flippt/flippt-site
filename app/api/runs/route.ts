import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { getRuns } from "@/lib/s3";

export const dynamic = "force-dynamic";

/** GET /api/runs: every hourly run of the last week, newest first. Login required; never cached. */
export async function GET() {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "Not logged in" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const runs = await getRuns();
    if (!runs) return NextResponse.json({ error: "No runs saved yet: the next hourly run (at :20) writes the first" }, { status: 404 });
    return NextResponse.json(runs, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("Failed to load runs:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
