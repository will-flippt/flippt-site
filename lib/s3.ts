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

export const getShows = () => getJson<Omit<ShowsResponse, "jobs">>("shows.json");
export const getJobs = () => getJson<Jobs>("jobs.json");
