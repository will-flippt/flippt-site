import Link from "next/link";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { HeroChart } from "./_home/HeroChart";
import { Pancake } from "./_home/Pancake";
import "./_home/home.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--display" });
const text = Inter({ subsets: ["latin"], variable: "--text" });

const STEPS = [
  ["📣", "Announced", "We spot new shows the moment they're announced, and when tickets go on sale.", "#fff1df"],
  ["🎟️", "On sale", "Face value and resale prices, checked again and again, for every show we track.", "#ffe6d1"],
  ["🔥", "Sold out", "The second face value runs dry, we see it, and how high resale jumps.", "#ffd6bd"],
  ["🥞", "Flip", "Right up to showtime we follow the price, so you know when to sell.", "#fff4e8"],
];

const FLOATIES = ["🥞", "🧈", "🍯", "🎟️", "✨", "🥞", "🎸", "✨", "🧈", "🎤"];

export default function Home() {
  return (
    <div className={`home ${display.variable} ${text.variable}`}>
      <div className="floaties" aria-hidden="true">
        {FLOATIES.map((f, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{f}</span>)}
      </div>

      <header className="nav">
        <Link href="/" className="brand" aria-label="Flippt home">
          <Pancake size={44} className="logo" />
          <span>flippt</span>
        </Link>
        <Link href="/login" className="cook small">Let&apos;s cook 🍳</Link>
      </header>

      <main>
        <section className="hero">
          <div className="pitch">
            <p className="kicker">Concert tickets, fresh off the griddle</p>
            <h1>
              Know which shows will <span className="sizzle">sell out</span> before they do.
            </h1>
            <p className="lede">
              Flippt watches thousands of shows from the day they&apos;re announced to the night they play:
              face value, resale prices and sell-outs, every day. So you know which ones are about to pop.
            </p>
            <Link href="/login" className="cook">Let&apos;s cook 🍳</Link>
          </div>
          <HeroChart />
        </section>

        <section className="steps">
          <h2>The life of a show <span aria-hidden="true">🎶</span></h2>
          <ol>
            {STEPS.map(([icon, title, text, bg], i) => (
              <li key={title} style={{ "--bg": bg, "--tilt": `${[-1.5, 1, -0.8, 1.6][i]}deg` } as React.CSSProperties}>
                <span className="icon" aria-hidden="true">{icon}</span>
                <b>{title}</b>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer>
        <Pancake size={22} /> © 2026 Flippt · made with butter
      </footer>
    </div>
  );
}
