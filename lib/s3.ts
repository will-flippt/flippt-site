import { S3Client, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";

const client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

export const BUCKET = process.env.S3_BUCKET || "";

export interface ArtistSnapshot {
  artist_name: string;
  snapshot_date: string;
  schema_version: string;
  spotify_id?: string;
  ticketmaster_id?: string;
  seatgeek_slug?: string;
  stubhub_performer_id?: string;
  lastfm_name?: string;
  events_json?: string;
  raw_data?: string;
}

export async function listArtists(): Promise<string[]> {
  const prefix = "artist=";
  const cmd = new ListObjectsV2Command({
    Bucket: BUCKET,
    Delimiter: "/",
    Prefix: prefix,
  });
  const res = await client.send(cmd);
  const artists = (res.CommonPrefixes || [])
    .map((p) => p.Prefix?.replace(prefix, "").replace("/", ""))
    .filter(Boolean) as string[];
  return artists.sort();
}

export async function getLatestSnapshot(artist: string): Promise<ArtistSnapshot | null> {
  const prefix = `artist=${artist}/`;
  const cmd = new ListObjectsV2Command({
    Bucket: BUCKET,
    Prefix: prefix,
  });
  const res = await client.send(cmd);
  const files = (res.Contents || [])
    .filter((o) => o.Key?.endsWith("snapshot.parquet"))
    .sort((a, b) => (b.LastModified?.getTime() || 0) - (a.LastModified?.getTime() || 0));

  if (!files.length) return null;

  const latest = files[0];
  const getCmd = new GetObjectCommand({ Bucket: BUCKET, Key: latest.Key });
  const obj = await client.send(getCmd);
  const body = await obj.Body?.transformToString();

  if (!body) return null;

  try {
    return JSON.parse(body) as ArtistSnapshot;
  } catch {
    return { artist_name: artist, snapshot_date: "", schema_version: "v1" };
  }
}

export async function getLatestSnapshotDate(artist: string): Promise<string | null> {
  const prefix = `artist=${artist}/`;
  const cmd = new ListObjectsV2Command({
    Bucket: BUCKET,
    Prefix: prefix,
  });
  const res = await client.send(cmd);
  const dates = (res.CommonPrefixes || [])
    .map((p) => p.Prefix?.match(/date=(\d{4}-\d{2}-\d{2})/)?.[1])
    .filter(Boolean)
    .sort()
    .reverse();
  return dates[0] || null;
}
