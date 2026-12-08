import { NextResponse } from "next/server";
import { getJobs, getShows } from "@/lib/s3";

export const dynamic = "force-dynamic";

/** GET /api/shows: every show we have something to say about, hottest first. */
export async function GET() {
  try {
    const [shows, jobs] = await Promise.all([getShows(), getJobs().catch(() => null)]);
    if (!shows) return NextResponse.json({ error: "Show data not built yet" }, { status: 404 });
    return NextResponse.json({ ...shows, jobs }, { headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=600" } });
  } catch (err) {
    console.error("Failed to load shows:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
