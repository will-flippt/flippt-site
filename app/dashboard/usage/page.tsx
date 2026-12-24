import type { Metadata } from "next";
import { getUsage } from "@/lib/s3";
import { BurnUp, Daily } from "./UsageCharts";
import "../dashboard.css";
import "../runs/runs.css";
import "./usage.css";

export const metadata: Metadata = { title: "Usage · Flippt", robots: { index: false } };
export const dynamic = "force-dynamic";

const n = (x: number) => Math.round(x).toLocaleString();
const date = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  .toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

/** Context.dev credits: what we've spent this billing month, what's left, and whether the month will end with some
 *  unused (flippt-data usage.py writes usage.json every hour). */
export default async function UsagePage() {
  const u = await getUsage();
  if (!u) return <p className="muted">No usage summary yet: the next hourly run (at :20) writes the first.</p>;
  const daysLeft = Math.ceil(u.cycle.days_left);
  const runsOut = u.pace > 0 && u.pace * u.cycle.days_left > u.left_now
    ? new Date(new Date(u.generated_at).getTime() + (u.left_now / u.pace) * 864e5).toISOString() : null;

  return (
    <>
      <div className="top">
        <h1>Usage</h1>
        <p className="muted">Updated {new Date(u.generated_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
      </div>
      <p className="muted">
        {u.plan.name}: {n(u.plan.credits)} credits a month for ${n(u.plan.usd)}. This month runs {date(u.cycle.start)} to {date(u.cycle.renews)} ({daysLeft} days left).
      </p>

      <p className="headline">
        {runsOut ? (
          <>At this pace we run out around <b className="hot">{date(runsOut)}</b>, before the plan renews on {date(u.cycle.renews)}.</>
        ) : u.projected_left > 0 ? (
          <>At this pace about <b className="hot">{n(u.projected_left)} credits</b> will be unused when the plan renews on {date(u.cycle.renews)}.
            That&apos;s about <b>{n(u.extra_reads)} more page reads</b>.</>
        ) : (
          <>At this pace we use about everything by {date(u.cycle.renews)}.</>
        )}
      </p>

      <div className="tiles">
        <div>
          <span>Left now</span>
          <b>{n(u.left_now)}</b>
          <small>{u.balance ? `Context.dev balance, ${date(u.balance.at)}` : `our count: ${n(u.plan.credits)} minus what we logged`}</small>
        </div>
        <div>
          <span>Today&apos;s budget</span>
          <b>{n(u.budget)}</b>
          <small>what was left this morning ÷ {daysLeft} days</small>
        </div>
        <div>
          <span>Spending pace</span>
          <b>{n(u.pace)}</b>
          <small>a day, average of the last {u.pace_days} days</small>
        </div>
        <div>
          <span>Unused at renewal</span>
          <b className={u.projected_left > 0 ? "hot" : ""}>{n(u.projected_left)}</b>
          <small>{runsOut ? `runs out ${date(runsOut)}` : `≈ ${n(u.extra_reads)} reads at ${u.page_read} credits each`}</small>
        </div>
      </div>

      <h2 className="section">This month</h2>
      <BurnUp u={u} />

      <h2 className="section">Each day</h2>
      <Daily u={u} />

      <p className="note">
        The budget follows the balance. Each day gets what was left that morning divided by the days to renewal, so a quiet
        day leaves more for the rest of the month. The day&apos;s last run (23:20 UTC) spends what&apos;s left on shows we
        otherwise skip (artists off our list, outside the 25% sample): one read a day or more after the on-sale, one in the
        show&apos;s last day. Credits left at renewal are lost.
      </p>
    </>
  );
}
