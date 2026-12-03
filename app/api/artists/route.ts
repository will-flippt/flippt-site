import { NextResponse } from "next/server";
import { getAllLatestSnapshots } from "@/lib/s3";

export const dynamic = "force-dynamic";

/** GET /api/artists: latest snapshot for every artist, with events and prices. */
export async function GET() {
  try {
    const artists = await getAllLatestSnapshots();
    return NextResponse.json({ artists });
  } catch (err) {
    console.error("Failed to load artists:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
