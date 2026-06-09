# Affiliate Finder

> Discover, evaluate, and manage high-end affiliate programs with smart scoring and analytics.

A premium dashboard for finding the best affiliate programs to promote — featuring a curated database of 55+ programs, an 8-factor scoring engine, URL scanner, and Chart.js analytics.

![Dashboard](https://img.shields.io/badge/Programs-55%2B-gold) ![Score](https://img.shields.io/badge/Scoring-8_Factor-10b981) ![Categories](https://img.shields.io/badge/Categories-8-38bdf8)

## Features

- **Curated Database** — 55+ high-end programs with real commission data across SaaS, Hosting, Finance, Education, E-commerce, Marketing, Travel & Luxury, Health & Wellness
- **Smart Scoring** — 8-factor weighted algorithm (Commission Value, Recurring Revenue, EPC, Cookie Duration, Brand Reputation, LTV, Support, Ease of Entry)
- **Explorer** — Filter by category, network, commission type, and tier with table/card views
- **Discovery Engine** — Scan any company URL for affiliate program pages
- **Analytics** — 6 Chart.js visualizations (score distribution, commission types, category breakdown, network distribution, top earners, cookie duration)
- **Detail Modals** — Full score breakdown, quality signals, performance metrics, notes management

## Quick Start

```bash
npm install
npm start
# → http://localhost:3000
```

## Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS, Chart.js
- **Backend**: Node.js, Express
- **Scraper**: Cheerio
- **Design**: Instrument Serif + Plus Jakarta Sans + JetBrains Mono, dark mode

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/programs` | List programs (filter, sort, paginate) |
| GET | `/api/programs/:id` | Get single program |
| POST | `/api/programs` | Add new program |
| PUT | `/api/programs/:id` | Update program |
| DELETE | `/api/programs/:id` | Delete program |
| POST | `/api/scan` | Scan URL for affiliate programs |
| GET | `/api/stats` | Dashboard statistics |
| GET | `/api/export` | Export as JSON or CSV |

## Live Demo

**[affiliate-finder-umber.vercel.app](https://affiliate-finder-umber.vercel.app)**

## Deploy Your Own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/cimedia-tech/affiliate-finder)

The project includes `vercel.json` and a serverless API wrapper. Static files are served via Vercel's CDN, API routes run as serverless functions.

## License

MIT
