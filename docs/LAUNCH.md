# Launch checklist

For posts, budget and ads, see [MARKETING.md](MARKETING.md).

## Before you publish

1. **Cache:** the Upstash database has used its free 500,000 requests for this month. Switch it to pay-as-you-go ($0.20 per 100,000 requests) and set the same `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` locally and in Vercel. After the December changes a page visit costs at most about 25 requests on a new server and none after that, and whole-market price refreshes no longer write a key per stock, so a small launch should stay at a few dollars a month. Without Redis the site is slow and the daily limits on AI tools hold only per server.
2. **SEBI:** get a securities lawyer's view before promoting the site. Scores, "Positive/Caution" signals, AI bull/bear price scenarios and broker targets may count as research that needs Research Analyst registration. A disclaimer does not settle this.
3. **Market data:** prices come from Yahoo Finance and NSE public pages, without a commercial licence. Check the terms or move to a licensed feed before charging money.
4. **Scheduled jobs:** Vercel runs them itself from the `crons` list in `vercel.json`, sending `Authorization: Bearer <CRON_SECRET>`; every job route refuses calls without it. Set `CRON_SECRET` in Vercel's Production environment (the same value as `.env.local`), and switch off any outside scheduler that calls these routes, or each job runs twice. The schedule needs Vercel Pro: on Hobby a job may run only once a day, and a deploy with more frequent jobs fails. `npm test` checks that every job route is scheduled. Each job is safe to run again, so you can also call one by hand with the header.

   This is the small-launch schedule, about 1,750 runs a month. `vercel.json` writes it in UTC; the times below are IST. Run the market-hours jobs more often only when traffic needs it.

   | Job | When (IST) | Without it |
   | --- | --- | --- |
   | `/api/cron/warm-universe` | Weekdays 10:00, 12:00, 14:00 and 16:00 | The first visitor waits while figures load |
   | `/api/cron/warm-technicals` | Weekdays 10:15, 12:15, 14:15 and 16:15 | No scans, map, market health or strength ratings until someone waits for them |
   | `/api/cron/check-alerts` | Weekdays every 15 minutes, 9:30 to 15:15 | Price alerts are not sent |
   | `/api/cron/daily-brief` | Weekdays 7:30 | No morning email |
   | `/api/cron/crawl-news` | Hourly from 6:00 to midnight | News goes stale, and announcements are missed. NSE's feed only holds one day, so a missed day cannot be recovered |
   | `/api/cron/guidance` | Every 2 hours | New call transcripts, press releases and presentations are not read or summarised |
   | `/api/cron/warm-ai` | 8:00 and 14:00 | The first visitor of a large company waits for its AI summary. Needs Redis to keep what it writes |
   | `/api/cron/inst-flows` | Weekdays 19:30 | Foreign and domestic fund buying is not updated |
   | `/api/cron/reddit-buzz` | Daily 12:30 | "Talked about" goes stale |
   | `/api/cron/warm-statements` | Sundays 3:00 | Statements, health scores and the growth a price assumes get old |

5. **AI models:** providers retire models without warning, and a model can answer yet be useless (cut off by its own thinking, or too slow for a page). Run `npm run check:ai` monthly: it asks every model for a real summary with its real settings. "busy" means the free tier's per-minute limit, not a fault. Groq's free tier allows each model 8,000 tokens a minute (about four summaries), so the AI cache in Redis matters: without it every page view calls a model.
6. **Grievance contact:** set `NEXT_PUBLIC_GRIEVANCE_OFFICER` to a real person's name.
7. **Database:** run every file in `supabase/migrations/` that production does not have yet, including `0044_filing_alerts.sql`.
8. **Domain:** see "Going live on your own domain" below.

## Going live on your own domain

1. Buy the domain and add it in Vercel (Project, Settings, Domains). Make it the primary domain.
2. In Vercel, set `NEXT_PUBLIC_SITE_URL=https://<domain>` for Production, then redeploy. Canonical links, the sitemap, emails and share cards all follow it, and visits to the old `stockaar.vercel.app` pages move to the domain (APIs stay reachable on both, so nothing breaks while you update webhooks).
3. Supabase, Authentication, URL configuration: set the Site URL to the domain and add `https://<domain>/auth/callback` to the redirect URLs. Keep the vercel.app one until you are sure.
4. Resend: add the domain, put its DNS records in at your registrar, and set `EMAIL_FROM="Stockaar <hello@<domain>>"`. Create a fresh API key for production while you are there.
5. Razorpay: change the website address and the webhook address to the domain.
6. Point the scheduled jobs and the marketing workflow (`NEXT_PUBLIC_SITE_URL` variable in GitHub) at the domain.
7. Google Search Console: add the domain and submit `https://<domain>/sitemap.xml`.

## Running it cheaply

Public pages are the same for every visitor: the session is read in the browser, and Vercel's CDN keeps each page for five minutes (`Vercel-CDN-Cache-Control` in `next.config.js`). Most visits therefore run no code. Keep it that way: a public page must not read cookies or the session on the server. Personal things (the account menu, the watchlist button, the AI summary) fill themselves in from the browser.

For a small customer base, start with:

| Service | Plan | Monthly |
| --- | --- | --- |
| Vercel | Pro (Hobby is for non-commercial use, and the site takes payments) | $20 |
| Supabase | Free until you have paying users, then Pro for backups | $0, then $25 |
| Upstash Redis | Pay-as-you-go | a few dollars |
| Groq (AI) | Free tier, with the fallbacks in `lib/ai/models.ts` | $0 until the assistant is busy |
| Resend (email) | Free (100 emails a day), then Pro above about 100 subscribers | $0, then $20 |
| Domain | `.in` or `.com` | about ₹100 |

That is about $20 to $70 a month, or ₹2,000 to ₹6,000, before the market data licence (item 3 above). The AI assistant is the cost that grows with users; it is login-only with daily limits per plan.

## Get into Google

1. Open [Search Console](https://search.google.com/search-console) and add the site as a URL-prefix property.
2. Choose the HTML tag method. Copy only the `content` value into `GOOGLE_SITE_VERIFICATION` in Vercel, then redeploy and press Verify.
3. Under Sitemaps, submit `sitemap.xml`.
4. Use URL Inspection to request indexing for `/`, `/scans`, `/screener`, `/map`, `/results`, `/week`, both calculators and five large stock pages.
5. Repeat the sitemap step in [Bing Webmaster Tools](https://www.bing.com/webmasters), which can import from Search Console.

Nobody can guarantee the top position. "Reliance share price" is held by NSE, Google Finance, Moneycontrol and Screener. Aim first for searches with less competition:

| Page | Searches to aim for |
| --- | --- |
| `/scans/...` | "stocks near 52 week high nse", "low debt high roe stocks", "golden cross stocks nse" |
| `/tools/returns` | "sip in tcs share calculator", "if i invested in itc 5 years ago" |
| `/compare/...` | "infosys vs tcs fundamentals", "irfc vs rvnl" |
| `/tools/capital-gains-tax-calculator` | "ltcg calculator shares 12.5%", "stcg tax calculator listed shares" |
| `/tools/sip-calculator` | "step up sip calculator with lumpsum" |
| `/guidance` | "concall guidance tracker" |
| `/results` | "quarterly results nse", "companies back to profit this quarter" |
| `/map` | "nse stock heatmap", "indian stock market map" |
| `/stock/...` | smaller companies, where fewer sites compete |
| `/learn/...` | specific beginner questions |

## Claims to avoid

- "Best stocks to buy", "sure-shot", "multibagger", or any promised or past return used to sell the product.
- "Real-time" prices. They can be about 15 minutes late.
- User counts, reviews or ratings you cannot prove. Publish a testimonial only with the person's written permission.
- "SEBI compliant" or "SEBI approved".
- Bought links, fake reviews and mass-produced pages. Google penalises them.

## After each deploy

Run `npm test` before pushing. GitHub runs the same checks on every push. Then open `/`, one stock, one scan and `/api/health` on the live site.
