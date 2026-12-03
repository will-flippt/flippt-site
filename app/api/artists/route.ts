import { NextResponse } from "next/server";
import { listArtists, getLatestSnapshotDate } from "@/lib/s3";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const artists = await listArtists();
    const withDates = await Promise.all(
      artists.map(async (name) => ({
        name,
        latest_snapshot: await getLatestSnapshotDate(name),
      }))
    );
    return NextResponse.json({ artists: withDates });
  } catch (err) {
    console.error("Failed to list artists:", err);
    return NextResponse.json(
      { error: "Failed to fetch artists" },
      { status: 500 }
    );
  }
}
