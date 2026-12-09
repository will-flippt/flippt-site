import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { getJobs, getShows } from "@/lib/s3";

export const dynamic = "force-dynamic";

/** GET /api/shows: every show we have something to say about, hottest first. Login required; never cached, so no shared copy can leak. */
export async function GET() {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "Not logged in" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const [shows, jobs] = await Promise.all([getShows(), getJobs().catch(() => null)]);
    if (!shows) return NextResponse.json({ error: "Show data not built yet" }, { status: 404 });
    return NextResponse.json({ ...shows, jobs }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("Failed to load shows:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
