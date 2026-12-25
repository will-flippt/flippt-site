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

/** Context.dev credits this billing month vs the plan (flippt-data flippt_data/usage.py). Written hourly. */
export interface UsageDay {
  day: string;
  spent: number;
  jobs: Record<string, number>;
  budget: number | null; // that day's budget (a fixed 3,500 before it followed the balance)
}
export interface Usage {
  generated_at: string;
  plan: { name: string; credits: number; renews_day: number; usd: number };
  budget: number; // today's: what was left when today began, over the days to renewal
  cycle: { start: string; renews: string; days: number; days_left: number };
  days: UsageDay[];
  spent: number;
  balance: { credits: number; at: string; day: string } | null; // what Context.dev last said is left
  left_now: number;
  pace: number; // average a day, last `pace_days` full days
  pace_days: number;
  projected_left: number; // at renewal, at this pace
  extra_reads: number; // page reads that leftover buys
  page_read: number; // credits a page read costs
}

/** Where shows come from and where each watched one is in its life (flippt-data onsale_watch.pipeline_summary). */
export type Group = "full" | "sparse" | "panel";
export type Schedule = "all_reads" | "three_reads" | "twice_daily" | "every_14d" | "last_week_only" | "not_read";
export interface Pipeline {
  generated_at: string;
  artists: { ranked: number; active: number; dormant: number; not_on_tm: number; live_draw: number };
  feeds: { onsale: number; onsale_upcoming: number; closing: number; shows: number };
  classes: Partial<Record<"list" | "live" | "sample" | "skipped", number>>; // every show in the two feeds
  upcoming: Partial<Record<"list" | "live" | "sample" | "skipped", number>>; // on-sale feed, not on sale yet
  watched: {
    shows: number;
    by_list: Partial<Record<"list" | "live" | "sample" | "panel", number>>;
    by_group: Partial<Record<Group, number>>;
    sold_out_seen: number;
    stopped_off_list: number;
  };
  // on-list shows we know of but don't track: not on sale yet; on sale before we started, in the full share
  // (a read every 14 days; middle_read = read in the last 14 days) or not (read only in their last week)
  untracked_list?: { not_on_sale: number; middle: number; middle_read: number; last_week_only: number };
  // every show we know of, once: artist on our list or not -> read schedule now -> why it has that schedule
  tree?: Record<"list" | "off", Partial<Record<Schedule, Record<string, number>>>>;
  stages: Record<"opening" | "middle" | "closing" | "sold_out", Record<Group, number>>;
  schedule: {
    opening_h: number[];
    closing_h: number[];
    sparse_opening_h: number[];
    sparse_closing_h: number[];
    middle_every_d: number;
    resale_every_h: number;
    resale_near_h: number;
    resale_near_every_h: number;
    panel_hours_utc: number[];
    full_share: number;
    off_list_share: number;
    marquee_acts: number;
    credits_per_read: number;
  };
}

export const getUsage = () => getJson<Usage>("usage.json");
export const getPipeline = () => getJson<Pipeline>("pipeline.json");
