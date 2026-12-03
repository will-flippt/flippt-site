import { NextResponse } from "next/server";
import { getLatestSnapshot } from "@/lib/s3";

export const dynamic = "force-dynamic";

/** GET /api/artists/:slug: latest snapshot for one artist (slug as in S3, e.g. "deftones"). */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const slug = decodeURIComponent(name);
  if (!/^[a-z0-9_-]+$/i.test(slug)) {
    return NextResponse.json({ error: "Invalid artist" }, { status: 400 });
  }
  try {
    const snapshot = await getLatestSnapshot(slug);
    if (!snapshot) return NextResponse.json({ error: "Artist not found" }, { status: 404 });
    return NextResponse.json(snapshot);
  } catch (err) {
    console.error(`Failed to load artist ${slug}:`, err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
