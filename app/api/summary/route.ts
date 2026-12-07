import { NextResponse } from "next/server";
import { getHealth, getJobs, getSummary } from "@/lib/s3";

export const dynamic = "force-dynamic";

/** GET /api/summary: one row per show across all artists (built by flippt-data's summary.py). */
export async function GET() {
  try {
    const [summary, health, jobs] = await Promise.all([getSummary(), getHealth().catch(() => null), getJobs().catch(() => null)]);
    if (!summary) return NextResponse.json({ error: "Summary not built yet" }, { status: 404 });
    return NextResponse.json({ ...summary, health, jobs }, { headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=600" } });
  } catch (err) {
    console.error("Failed to load summary:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
