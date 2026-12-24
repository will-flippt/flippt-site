import Link from "next/link";
import { HeroChart } from "./_home/HeroChart";
import { Mark } from "./_home/Mark";
import { Skyline } from "./_home/Skyline";
import "./_home/home.css";

const STEPS = [
  ["Announced", "We spot new shows the moment they're announced, and when their tickets go on sale."],
  ["On sale", "Face value and resale prices, read again and again, for every show we track."],
  ["Sold out", "The moment face value runs dry we see it, and how far resale jumps."],
  ["Flip", "Right up to showtime we follow the price, so you know when to sell."],
];

export default function Home() {
  return (
    <div className="home">
      <div className="backdrop" aria-hidden="true">
        <div className="haze" />
        <Skyline />
        <div className="rain" />
        <div className="scan" />
      </div>

      <header className="nav">
        <Link href="/" className="brand" aria-label="Flippt home">
          <Mark size={38} className="logo" />
          <span>FLIPPT</span>
        </Link>
        <Link href="/login" className="jack small">Log in</Link>
      </header>

      <main>
        <section className="hero">
          <div className="pitch">
            <p className="kicker"><span className="live" /> Live ticket market feed<span className="cursor">_</span></p>
            <h1>
              Know which shows will <span className="neon">sell out</span> before they do.
            </h1>
            <p className="lede">
              Flippt watches thousands of shows from the day they&apos;re announced to the night they play:
              face value, resale prices and sell-outs, every day. So you know which ones are about to pop.
            </p>
            <Link href="/login" className="jack">Enter the dashboard <span aria-hidden="true">→</span></Link>
          </div>
          <HeroChart />
        </section>

        <section className="steps">
          <h2><span className="dim">{"//"}</span> The life of a show</h2>
          <ol>
            {STEPS.map(([title, body], i) => (
              <li key={title}>
                <span className="idx">0{i + 1}</span>
                <b>{title}</b>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer>
        <Mark size={18} /> © 2026 Flippt
      </footer>
    </div>
  );
}
