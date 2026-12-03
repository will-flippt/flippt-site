# flippt-site — Context from flippt-data Session (2026-12-03)

## What flippt-site Is

- Single-page static site deployed on Vercel
- Currently just a landing page (`index.html`, no framework)
- Project ID: `prj_wHwzvUy9WKCJeC7z1xartBINhl1m`
- Org ID: `team_x573nLSoRt1wZnySKT1hFVLr`
- Describes the vision: "Market data for live music"
- Three pillars: Popularity, Primary sales, Resale
- **No actual data or dashboard yet**

## What flippt-data Built (Adjacent Repo: `/home/ubuntu/projects/flippt-data`)

A multi-source ticket scraping pipeline that produces artist-centric parquet snapshots:

### Architecture
```
Ticketmaster Discovery API (free) → event URLs
Context.dev API ($20/mo, 10K req) → scrapes pages
    ↓
Merge sources per event → artist snapshot
    ↓
S3 Parquet: artist={name}/date={YYYY-MM-DD}/snapshot.parquet
```

### Sources Working
| Source | Method | Data |
|--------|--------|------|
| Ticketmaster | Discovery API → Context.dev | Event IDs, section/row pricing |
| SeatGeek | Context.dev | Tour-wide min prices |
| StubHub | Context.dev | Price tiers, availability, listing count |

### Data Schema (v1)
One parquet file per (artist, snapshot_date). Core columns never change:
- `artist_name`, `snapshot_date`, `schema_version`, `scraped_at`
- Identifier columns: `spotify_id`, `ticketmaster_id`, `seatgeek_slug`, `stubhub_performer_id`, `lastfm_name`
- `events_json` — flexible JSON blob with events array, each event has `sources[]` array
- `raw_data` — full source response for debugging

### API Keys (in flippt-data/.env)
- `CONTEXT_DEV_API_KEY` — paid tier ($20/mo, 10K/mo, 10 concurrent)
- `TICKETMASTER_KEY` — free Discovery API
- `SEATGEEK_SECRET` / `SEATGEEK_CLIENT_ID` — present but not yet used
- `VAST_API_KEY` / `VAST_SSH_PUBKEY` — unrelated infra

### Known Issues Fixed
- Event deduplication: date normalization (SeatGeek "Friday, June 11, 2027" → "2027-06-11")
- SeatGeek venue parsing: regex was capturing time string in venue field
- Context.dev rate limiting: 0.5s delay + exponential backoff on 429s

## What the Dashboard Should Be

User's vision for flippt.xyz:

1. **Data source health** — which sources are pulling, when was last successful scrape, any failures
2. **Big artists with active tours** — list of artists with upcoming events and pricing data
3. **Event detail view** — per-event pricing across sources, availability, tiers
4. **Eventually: profit recommendations** — "buy face value for these now, % chance of at least 1.5x profit of 89%"

The data pipeline (flippt-data) feeds S3 parquet. The dashboard (flippt-site) reads from S3 and visualizes it.

## Tech Decisions Needed

- **Frontend framework**: Currently plain HTML. Need React/Next.js for dashboard?
- **Data access**: How does flippt-site read S3 parquet? (API route, pre-render, client-side with credentials?)
- **Auth**: Dashboard for internal use only, or public?
- **Deployment**: Already on Vercel — keep it there?

## Key Files in flippt-data

```
flippt_data/
├── schema.py              # Stable schema definition (v1)
├── artist_orchestrator.py # Merges sources → artist snapshot
├── artist_writer.py       # Parquet writer (S3 + local)
├── context_client.py      # Context.dev HTTP client with retry
├── config.py              # Env-based config
├── main.py                # CLI: python -m flippt_data.main <artist>
└── sources/
    ├── base.py            # SourceScraper interface
    ├── ticketmaster.py    # Discovery API + page scraper
    ├── stubhub.py         # StubHub scraper with tier classification
    └── seatgeek.py        # SeatGeek tour scraper
```

### CLI Usage
```bash
cd /home/ubuntu/projects/flippt-data
browser/.venv/bin/python -m flippt_data.main deftones
browser/.venv/bin/python -m flippt_data.main deftones --sources ticketmaster seatgeek
browser/.venv/bin/python -m flippt_data.main deftones --output ./deftones.parquet
browser/.venv/bin/python -m flippt_data.main deftones --s3 --s3-bucket my-bucket
```

### Test Scripts
- `test_artist_snapshot.py` — full pipeline test (TM + SeatGeek)
- `test_quick.py` — quick 3-event test
- `test_multi_source.py` — multi-source test

## User Preferences & Notes

- Cost-conscious about infrastructure
- Cares about ethics of proxy networks
- Prefers writing secrets to files directly, not in chat
- Wants backwards-compatible schema (data queryable across iterations)
- Artist-centric data model (not event-centric) to avoid duplication
- Cross-source artist matching is the core long-term value
- Has both Claude and Qwen CLIs installed
