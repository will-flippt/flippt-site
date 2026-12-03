import { NextResponse } from "next/server";
import { getLatestSnapshot } from "@/lib/s3";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  try {
    const snapshot = await getLatestSnapshot(decodeURIComponent(name));
    if (!snapshot) {
      return NextResponse.json({ error: "Artist not found" }, { status: 404 });
    }
    return NextResponse.json(snapshot);
  } catch (err) {
    console.error(`Failed to fetch artist ${name}:`, err);
    return NextResponse.json(
      { error: "Failed to fetch artist" },
      { status: 500 }
    );
  }
}
