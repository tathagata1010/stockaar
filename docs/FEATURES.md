# Feature Catalog

What exists, where it lives, and who can see it. Market pages are open to everyone. Personal pages need a login.

## Find stocks

| Page | What it does | Main code |
| --- | --- | --- |
| `/scans`, `/scans/[id]` | 44 ready-made lists, each with its rule. Price scans also show a track record and who is new this week | `lib/scans.ts`, `lib/price-rules.ts`, `lib/track-record.ts` |
| `/scans/match` | Every scan one stock passes, and stocks ranked by matches | `lib/scans.ts` |
| `/screener` | 46 filters, themes, management outlook, typed search in English, Hindi or Hinglish, saved scans | `lib/screen.ts`, `lib/ask-scan.ts` |
| `/screener?rule=` | Write a rule by hand, or paste one from Screener.in | `lib/formula.ts` |
| `/themes`, `/themes/[id]` | 33 themes and 7 business groups, from defence to Tata, against the Nifty | `lib/themes.ts`, `lib/theme-data.ts` |
| `/map` | Every large company as a box, coloured by return or strength | `lib/treemap.ts` |
| `/hot-stocks`, `/anomalies`, `/trending` | Movers, unusual activity, stocks people are discussing | `lib/market.ts`, `lib/reddit-buzz.ts` |
| `/stocks`, `/compare/[pair]` | A to Z list, two companies side by side | `lib/compare.ts` |

## Understand the market

| Page | What it does | Main code |
| --- | --- | --- |
| `/dashboard` | Indices, scans and movers today | `lib/market.ts` |
| `/market` | Breadth over the past year: how many stocks are behind the index | `lib/technical-universe.ts` |
| `/week` | Five sessions in a few numbers. Source for the weekly post | `lib/week.ts` |
| `/sectors`, `/indices/[slug]` | Industry and index pages | `lib/market.ts` |
| `/results` | Latest quarter against a year ago, for every company | `lib/fundamentals.ts` |
| `/announcements` | NSE filings sorted by kind, without routine notices | `lib/announcements.ts` |
| `/concalls` | Every latest earnings call in three lines, with tone, result grade, targets raised or cut, and search across what was said | `lib/concalls.ts`, `lib/guidance/concall.ts` |
| `/guidance` | Whose management is upbeat or careful, with exact quotes | `lib/outlook.ts`, `lib/guidance/transcripts.ts` |
| `/calendar`, `/news` | Result dates and IPOs, headlines | `lib/news.ts` |

## One stock: `/stock/[symbol]`

Chart, strength and trend, what is going well and what is worth a closer look, quick checks, the latest earnings call (three lines, what happened, what they expect against the call before, growth drivers, admitted problems, questions they did not answer, each line opening to the exact words), the results in plain words (quarter, year, three years, cash, debt, by fixed rules), results by quarter and year, nine-question health score (Piotroski), full statements and ratios by year with a four-year trend on each line, the growth its price assumes, P/E at each year end against today, what management expects, press releases and presentations summarised in plain words with each point opening to the lines it came from, how it compares with a typical company in the same industry (NSE's classification, never an unrelated sector) and a table of those peers, announcements, news, AI summary (login), returns against the Nifty, scores, fundamentals, owners, dividends and splits, analysts, about, what changed since you last looked (kept in the browser), recently viewed stocks, and next steps that compare it with its closest rivals.

## Tools

`/tools/returns`, `/tools/priced-in` (reverse DCF), `/tools/sip-calculator`, `/tools/capital-gains-tax-calculator`, `/tools/doctor`, `/tools/portfolio`, `/tools/stock-check`, `/tools/rsi`.

`/connect` explains the MCP server at `/api/mcp`, which lets Claude, ChatGPT and other assistants use the scans. It is read-only and returns our own ratings and lists, not a price feed.

## Login needed

`/watchlist` (15 stocks), `/alerts` (15), `/account`, `/read`, `/research`, AI summaries.

## Plans

Everything is free while Pro is being prepared. Planned Pro (₹299 a month, ₹2,999 a year): unlimited watchlist and alerts, higher AI limits. Limits live in `PLANS` in `lib/constants.ts`.

## Not covered, because it needs paid data

Live concalls, monthly mutual fund holdings, ten-year statements (the free feed has four years), intraday data without delay, and BSE-only companies.

## Required everywhere

Every market page shows *"For informational purposes only. Not investment advice."* through `<PageFooter />` or `<Disclaimer />`.
