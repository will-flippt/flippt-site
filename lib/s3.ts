import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";

// Vercel reserves AWS_REGION / AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY, so on Vercel set the
// FLIPPT_AWS_* names. If no keys are set, the default AWS credential chain is used (local/EC2 role).
const accessKeyId = process.env.FLIPPT_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.FLIPPT_AWS_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

const client = new S3Client({
  region: process.env.S3_REGION || "us-east-2", // flippt-data-dev lives in us-east-2
  ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
});

const BUCKET = process.env.S3_BUCKET || "flippt-data-dev";
const PREFIX = process.env.S3_PREFIX ?? "artist_snapshots/";

export type Stage = "face" | "soon" | "sold_out";
export type SeriesKey = "face" | "stubhub" | "tm_resale" | "seatgeek";
/** [ISO time, lowest price] */
export type Point = [string, number];

/** One show. Built hourly by flippt-data (flippt_data/shows.py), which documents stage and heat. */
export interface Show {
  id: string;
  stage: Stage;
  confirmed: boolean; // sold_out only: false = we saw resale tickets but no "sold out" message
  artist: string;
  name: string;
  date: string;
  start: string;
  onsale: string | null;
  venue: string;
  city: string | null;
  state: string | null;
  ga: boolean | null;
  ga_venue: boolean | null; // the venue is all standing GA (9:30 Club): ≥95% of every listing seen there is GA; null = too few seen
  listeners: number | null;
  url: string | null;
  stubhub_url: string | null;
  checked_at: string | null;
  readings: number;
  face: number | null;
  resale: number | null;
  premium: number | null; // resale / face - 1
  series: Partial<Record<SeriesKey, Point[]>>;
  heat: number | null;
  why: string[];
  list?: "list" | "sample" | "live"; // on our artist list, or the off-list sample / fringe acts
  // seen on sale at face, then sold out: when we last saw face value, at what price, and first saw it gone
  sold_on_watch?: { face_last_seen: string; face_last: number; sold_out_seen: string } | null;
}

/** Written hourly by flippt-data's watchdog: which scheduled jobs have failed or are overdue. */
export interface Jobs {
  checked_at: string;
  problems: string[];
}

export interface ShowsResponse {
  generated_at: string;
  shows: Show[];
  jobs: Jobs | null;
}

async function getJson<T>(name: string): Promise<T | null> {
  try {
    const obj = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key: `${PREFIX}_summary/${name}` }));
    return JSON.parse(await obj.Body!.transformToString()) as T;
  } catch (err) {
    if ((err as { name?: string }).name === "NoSuchKey") return null;
    throw err;
  }
}

/** One hourly run of flippt-data's watch job (flippt_data/run_report.py summary). Written after every run. */
export type Bucket = "unknown" | "failed" | "no_stubhub";
export interface RunExample {
  name: string | null;
  venue: string | null;
  date: string | null;
  url: string | null;
  site: string | null;
  check: string;
  group: string; // full | sparse
  list: "list" | "sample" | "live"; // on our artist list | test sample | fringe artist sample
  status: string;
  why: string;
  stubhub_url: string | null;
}
export interface Run {
  started: string;
  checks: number;
  status: Record<string, number>; // on_sale, unknown, resale_only, sold_out, failed, and rarer ones (vip_only…)
  groups: { group: string; check: string; checks: number }[];
  stubhub: { attempts: number; because: { sold_now: number; unknown: number }; result: Record<string, number> };
  new_sellouts: number;
  credits: { run: number; today: number; cap: number; waiting: number };
  watching: { shows: number; seen_sold_out: number };
  reasons: Record<Bucket, [string, number][]>;
  examples: Record<Bucket, RunExample[]>;
  on_list: Record<Bucket, number>;
}
export interface RunsResponse {
  updated_at: string;
  runs: Run[]; // newest first, last 7 days
}

export const getShows = () => getJson<Omit<ShowsResponse, "jobs">>("shows.json");
export const getRuns = () => getJson<RunsResponse>("runs.json");
export const getJobs = () => getJson<Jobs>("jobs.json");
