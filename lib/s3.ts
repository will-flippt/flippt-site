import { S3Client, ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { parquetReadObjects } from "hyparquet";

// Vercel reserves AWS_REGION / AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY, so on Vercel set the
// FLIPPT_AWS_* names. If no keys are set, the default AWS credential chain is used (local/EC2 role).
const accessKeyId = process.env.FLIPPT_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.FLIPPT_AWS_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

const client = new S3Client({
  region: process.env.S3_REGION || "us-east-2", // flippt-data-dev lives in us-east-2
  ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
});

export const BUCKET = process.env.S3_BUCKET || "flippt-data-dev";
export const PREFIX = process.env.S3_PREFIX ?? "artist_snapshots/";

export interface SourceData {
  source: string;
  scraped_at?: string;
  url?: string;
  tickets_available?: boolean | null;
  listing_count?: number | null;
  min_price?: number | null;
  max_price?: number | null;
  price_tiers?: Record<string, unknown>;
}

export interface Event {
  event_id: string;
  event_date: string;
  venue: string;
  city: string;
  state: string;
  sources: SourceData[];
  min_price: number | null; // lowest min_price across sources
  max_price: number | null; // highest max_price across sources
}

export interface ArtistSnapshot {
  slug: string;
  artist_name: string;
  snapshot_date: string;
  scraped_at: string;
  schema_version: number;
  ids: Record<string, string | null>;
  events: Event[];
}

/** slug -> key of that artist's latest snapshot.parquet */
async function latestKeys(onlySlug?: string): Promise<Map<string, string>> {
  const prefix = onlySlug ? `${PREFIX}artist=${onlySlug}/` : PREFIX;
  const latest = new Map<string, string>();
  let token: string | undefined;
  do {
    const res = await client.send(
      new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token })
    );
    for (const o of res.Contents || []) {
      const m = o.Key?.match(/artist=([^/]+)\/date=\d{4}-\d{2}-\d{2}\/snapshot\.parquet$/);
      if (!m) continue;
      const prev = latest.get(m[1]);
      if (!prev || o.Key! > prev) latest.set(m[1], o.Key!); // date=YYYY-MM-DD sorts lexically
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return latest;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeEvent(e: any): Event {
  const sources: SourceData[] = Array.isArray(e.sources) ? e.sources : [];
  const mins = sources.map((s) => s.min_price).filter((p): p is number => typeof p === "number");
  const maxs = sources.map((s) => s.max_price).filter((p): p is number => typeof p === "number");
  return {
    event_id: e.event_id ?? "",
    event_date: e.event_date ?? "",
    venue: e.venue ?? "",
    city: e.city ?? "",
    state: e.state ?? "",
    sources,
    min_price: mins.length ? Math.min(...mins) : null,
    max_price: maxs.length ? Math.max(...maxs) : null,
  };
}

async function readSnapshot(slug: string, key: string): Promise<ArtistSnapshot> {
  const obj = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const bytes = await obj.Body!.transformToByteArray();
  const file = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [row] = (await parquetReadObjects({ file })) as Record<string, any>[];

  let events: Event[] = [];
  try {
    const parsed = JSON.parse(row.events_json || "[]");
    events = (Array.isArray(parsed) ? parsed : parsed.events || []).map(normalizeEvent);
  } catch {
    /* malformed events_json: show artist with no events */
  }
  events.sort((a, b) => a.event_date.localeCompare(b.event_date));

  return {
    slug,
    artist_name: row.artist_name,
    snapshot_date: row.snapshot_date,
    scraped_at: row.scraped_at,
    schema_version: Number(row.schema_version),
    ids: {
      Spotify: row.spotify_id ?? null,
      Ticketmaster: row.ticketmaster_id ?? null,
      SeatGeek: row.seatgeek_slug ?? null,
      StubHub: row.stubhub_performer_id ?? null,
      "Last.fm": row.lastfm_name ?? null,
    },
    events,
  };
}

export async function getAllLatestSnapshots(): Promise<ArtistSnapshot[]> {
  const keys = await latestKeys();
  return Promise.all([...keys].map(([slug, key]) => readSnapshot(slug, key)));
}

export async function getLatestSnapshot(slug: string): Promise<ArtistSnapshot | null> {
  const key = (await latestKeys(slug)).get(slug);
  return key ? readSnapshot(slug, key) : null;
}

// ---------- summary (one JSON for the whole dashboard) ----------

export interface ShowRow {
  artist_slug: string;
  artist_name: string;
  monthly_listeners: number | null;
  event_id: string;
  date: string;
  venue: string;
  city: string;
  state: string;
  tm_face: number | null;
  tm_platinum: number | null;
  tm_resale: number | null;
  tm_listings: number | null;
  tm_status?: "success" | "sold_out" | "no_listings" | null;
  primary_status?: string | null;
  sold_out?: boolean | null;
  ga_share?: number | null;
  is_ga?: boolean | null;
  days_to_show?: number | null;
  venue_id?: string | null;
  genre?: string | null;
  public_onsale_start?: string | null;
  sh_min: number | null;
  sh_max: number | null;
  sh_listings: number | null;
  sg_min: number | null;
  best_resale: number | null;
  resale_vs_face: number | null;
  urls: { ticketmaster: string | null; stubhub: string | null; seatgeek: string | null };
  sources: string[];
}

export interface Summary {
  generated_at: string;
  artists: {
    slug: string;
    name: string;
    snapshot_date: string;
    scraped_at: string;
    monthly_listeners: number | null;
    listener_rank: number | null;
    events: number;
  }[];
  events: ShowRow[];
  health?: Health | null;
  jobs?: Jobs | null;
}

/** Written by flippt-data's daily run (flippt_data/daily.py) at start and end of every run. */
export interface Health {
  run_date: string;
  started_at: string;
  finished_at: string | null;
  status: "running" | "ok" | "partial" | "failed";
  watchlist: number;
  done: string[];
  deferred_budget: string[];
  errors: { artist: string; error: string }[];
  credits_spent: number | null;
  credits_left: number | null;
  shows?: number;
  labels?: { sold_out: number; on_sale: number; unknown: number };
}

/** Written hourly by flippt-data's watchdog: which scheduled jobs have failed or are overdue. */
export interface Jobs {
  checked_at: string;
  problems: string[];
}

export async function getJobs(): Promise<Jobs | null> {
  try {
    const obj = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key: `${PREFIX}_summary/jobs.json` }));
    return JSON.parse(await obj.Body!.transformToString()) as Jobs;
  } catch (err) {
    if ((err as { name?: string }).name === "NoSuchKey") return null;
    throw err;
  }
}

export const HEALTH_KEY = `${PREFIX}_summary/health.json`;

export async function getHealth(): Promise<Health | null> {
  try {
    const obj = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key: HEALTH_KEY }));
    return JSON.parse(await obj.Body!.transformToString()) as Health;
  } catch (err) {
    if ((err as { name?: string }).name === "NoSuchKey") return null;
    throw err;
  }
}

export const SUMMARY_KEY = `${PREFIX}_summary/latest.json`;

export async function getSummary(): Promise<Summary | null> {
  try {
    const obj = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key: SUMMARY_KEY }));
    return JSON.parse(await obj.Body!.transformToString()) as Summary;
  } catch (err) {
    if ((err as { name?: string }).name === "NoSuchKey") return null;
    throw err;
  }
}
