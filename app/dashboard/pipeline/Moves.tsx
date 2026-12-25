"use client";

import { useEffect, useState } from "react";

/** How a show moves from one read schedule to another: a few true-to-the-code stories, stepped through. */

const BOXES = [
  { key: "not_read", name: "Not read" },
  { key: "every_14d", name: "Every 14 days" },
  { key: "last_week_only", name: "Last week only" },
  { key: "three_reads", name: "3 reads" },
  { key: "all_reads", name: "All reads" },
  { key: "done", name: "Show over" },
] as const;
type Box = (typeof BOXES)[number]["key"];
type Step = { at: Box; when: string; text: string; sold?: boolean };

const STORIES: { name: string; show: string; steps: Step[] }[] = [
  {
    name: "New show, artist on our list",
    show: "Static Bloom @ Hall 9",
    steps: [
      { at: "not_read", when: "Announced", text: "Not on sale yet, so nothing to read." },
      { at: "all_reads", when: "On-sale", text: "A random pick puts it in the 25% that get every read. (The other 75% go to 3 reads.)" },
      { at: "all_reads", when: "Day 1", text: "Reads at 1 hour, 6 hours and 1 day after the on-sale. Face value still on sale." },
      { at: "all_reads", when: "Day 3", text: "The 3-day read finds it sold out. StubHub reads start: daily, every 4 hours in the last 3 days.", sold: true },
      { at: "done", when: "Show day", text: "The show happens. We stop reading it." },
    ],
  },
  {
    name: "Older show, artist on our list",
    show: "Night Arcade @ The Vault",
    steps: [
      { at: "not_read", when: "Before Dec 10", text: "Went on sale before we started, so we missed its on-sale. Not in the random 25%: no reads yet." },
      { at: "last_week_only", when: "7 days out", text: "It shows up in the last-week feed. Reads at 7 days and 1 day before the show." },
      { at: "last_week_only", when: "1 day out", text: "Last read. (A show in the random 25% would have been read every 14 days until now, then 4 times this week.)" },
      { at: "done", when: "Show day", text: "The show happens. We stop reading it." },
    ],
  },
  {
    name: "Artist off our list: leftover credits",
    show: "Velvet Hum @ Pier 4",
    steps: [
      { at: "not_read", when: "Today", text: "The artist isn't on our list and isn't in the 25% of off-list artists we track. No reads." },
      { at: "not_read", when: "23:20 UTC", text: "At this pace credits would be left unused at renewal, so the off-list share goes up a step: from 25% to 30%." },
      { at: "all_reads", when: "Same run", text: "This artist falls inside the new 30%. Its shows that just went on sale, go on sale later, or are in their last week now get every read." },
      { at: "all_reads", when: "For good", text: "The share never goes down, so the show keeps this schedule until the show." },
    ],
  },
  {
    name: "Artist off our list: two nights in a row",
    show: "Moss Theory @ Garcia's",
    steps: [
      { at: "not_read", when: "Today", text: "The artist isn't on our list and wasn't picked. No reads." },
      { at: "not_read", when: "Feed", text: "The on-sale feed lists the artist at the same venue two nights in a row. That's a sign of a big draw." },
      { at: "all_reads", when: "Same run", text: "We track the artist for good: its shows that just went on sale, go on sale later, or are in their last week get every read." },
      { at: "all_reads", when: "Later", text: "The same happens when any show of theirs that we read is seen sold out." },
    ],
  },
];

export function Moves() {
  const [story, setStory] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const s = STORIES[story];
  const cur = s.steps[step];
  const idx = BOXES.findIndex((b) => b.key === cur.at);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (step < s.steps.length - 1) setStep(step + 1);
      else { setStory((story + 1) % STORIES.length); setStep(0); }
    }, step === s.steps.length - 1 ? 3600 : 3000);
    return () => clearTimeout(t);
  }, [playing, step, story, s.steps.length]);

  const pick = (i: number) => { setStory(i); setStep(0); };
  return (
    <div className="moves">
      <div className="tabs" role="tablist">
        {STORIES.map((x, i) => (
          <button key={x.name} role="tab" aria-selected={i === story} onClick={() => pick(i)}>{x.name}</button>
        ))}
      </div>
      <div className="lanes" aria-hidden="true">
        {BOXES.map((b, i) => (
          <div key={b.key} className={`lane${i === idx ? " on" : ""}${b.key === "done" ? " end" : ""}`}>{b.name}</div>
        ))}
        <div className="token" style={{ left: `${((idx + 0.5) / BOXES.length) * 100}%` }}>
          <i className={cur.sold ? "sold" : ""} />
          <span>{s.show}{cur.sold ? " · SOLD OUT" : ""}</span>
        </div>
      </div>
      <div className="caption" aria-live="polite">
        <b>{cur.when}</b>
        <span>{cur.text}</span>
      </div>
      <div className="controls">
        <button onClick={() => setStep(Math.max(0, step - 1))} aria-label="Back">◀</button>
        <button onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
        <button onClick={() => setStep(Math.min(s.steps.length - 1, step + 1))} aria-label="Next">▶</button>
        <span className="dots">
          {s.steps.map((_, i) => (
            <button key={i} className={i === step ? "on" : ""} onClick={() => setStep(i)} aria-label={`Step ${i + 1}`} />
          ))}
        </span>
      </div>
    </div>
  );
}
