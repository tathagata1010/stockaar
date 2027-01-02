# Launch checklist

For posts, budget and ads, see [MARKETING.md](MARKETING.md).

## Before you publish

1. **Cache:** the Upstash database has used its free 500,000 requests for this month. Switch it to pay-as-you-go ($0.20 per 100,000 requests) and set the same `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` locally and in Vercel. After the December changes a page visit costs at most about 25 requests on a new server and none after that, and whole-market price refreshes no longer write a key per stock, so a small launch should stay at a few dollars a month. Without Redis the site is slow and the daily limits on AI tools hold only per server.
2. **SEBI:** get a securities lawyer's view before promoting the site. Scores, "Positive/Caution" signals, AI bull/bear price scenarios and broker targets may count as research that needs Research Analyst registration. A disclaimer does not settle this.
3. **Market data:** prices come from Yahoo Finance and NSE public pages, without a commercial licence. Check the terms or move to a licensed feed before charging money.
4. **Scheduled jobs:** Vercel calls them at the times in `vercel.json`, with `Authorization: Bearer <CRON_SECRET>` from its own Production settings; every job route refuses calls without it. This needs the Pro plan. Hobby rejects a deployment with jobs that run more than once a day.
   - Switch off any other scheduler that calls these routes, such as the cron-job.org one set up in July 2026, or each job runs twice and uses twice the Redis requests.
   - To run a job at once, or see how the last run went: Vercel, Project, Settings, Cron Jobs.
   - `npm test` checks that every job route is scheduled.

   This is the small-launch schedule, about 3,400 runs a month. The file writes it in UTC; the times below are IST. Run the market-hours jobs more often only when traffic needs it.

   | Job | When (IST) | Without it |
   | --- | --- | --- |
   | `/api/cron/warm-universe` | Weekdays 10:02, 12:02, 14:02 and 16:02 | The first visitor waits while figures load |
   | `/api/cron/warm-technicals` | Weekdays 10:17, 12:17, 14:17 and 16:17 | No scans, map, market health or strength ratings until someone waits for them |
   | `/api/cron/check-alerts` | Every 30 minutes, 8:38 to 21:08, every day; every 15 minutes from 9:38 to 15:23 on weekdays (two lines in `vercel.json`) | No alerts are sent. News and filings are made up for by the next run, prices are not |
   | `/api/cron/daily-brief` | Weekdays 7:27 | No morning email. Nobody gets two in a day, however often it is called |
   | `/api/cron/crawl-news` | Hourly, 5:41 to 23:41 | News goes stale, and announcements are missed. NSE's feed only holds one day, so a missed day cannot be recovered |
   | `/api/cron/guidance` | Every 2 hours | New call transcripts, press releases and presentations are not read or summarised |
   | `/api/cron/warm-ai` | 8:06 and 14:06 | The first visitor of a large company waits for its AI summary. Needs Redis to keep what it writes |
   | `/api/cron/inst-flows` | Weekdays 19:37 | Foreign and domestic fund buying is not updated |
   | `/api/cron/reddit-buzz` | Daily 12:43 | "Talked about" goes stale |
   | `/api/cron/tell-search` | Daily 21:50 | Bing, and the assistants that read its index, hear of changed pages later. Google is not part of this; it reads the sitemap |
   | `/api/cron/start-posts` | Every 15 minutes, 7:30 to 21:15; does something at twelve of them | Social media posts wait for GitHub's own timer, which is hours late. Needs `MARKETING_START_KEY`, see [MARKETING.md](MARKETING.md) |
   | `/api/cron/warm-statements` | Sundays 3:11 | Statements, health scores and the growth a price assumes get old |

5. **AI models:** providers retire models without warning, and a model can answer yet be useless (cut off by its own thinking, or too slow for a page). Run `npm run check:ai` monthly: it asks every model for a real summary with its real settings. "busy" means the free tier's per-minute limit, not a fault. Groq's free tier allows each model 8,000 tokens a minute (about four summaries), so the AI cache in Redis matters: without it every page view calls a model.
6. **Grievance contact:** set `NEXT_PUBLIC_GRIEVANCE_OFFICER` to a real person's name.
7. **Database:** run every file in `supabase/migrations/` that production does not have yet, including `0044_filing_alerts.sql`. Supabase, SQL Editor: paste the file, Run.
   - **Notifications on phones** need `0047_push_devices.sql` and a pair of keys. Make the pair once with `npx web-push generate-vapid-keys`, add `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Vercel (Production only, the private one marked Sensitive) and redeploy. Run the SQL first. Without the keys nothing about notifications is shown. Keep the pair: a new one turns everybody's notifications off.
8. **Domain:** see "Going live on your own domain" below.

## Going live on your own domain

1. Buy the domain and add it in Vercel (Project, Settings, Domains). Make it the primary domain.
2. In Vercel, set `NEXT_PUBLIC_SITE_URL=https://<domain>` for Production, then redeploy. Canonical links, the sitemap, emails and share cards all follow it, and visits to the old `stockaar.vercel.app` pages move to the domain (APIs stay reachable on both, so nothing breaks while you update webhooks).
3. Supabase, Authentication, URL configuration: set the Site URL to the domain and add `https://<domain>/auth/callback` to the redirect URLs. Keep the vercel.app one until you are sure.
4. Resend: add the domain, put its DNS records in at your registrar, and set `EMAIL_FROM="Bazaardots <hello@<domain>>"`. Create a fresh API key for production while you are there.
5. Razorpay: change the website address and the webhook address to the domain.
6. Point the marketing workflow (`NEXT_PUBLIC_SITE_URL` variable in GitHub) at the domain.
7. Google Search Console: add the domain and submit `https://<domain>/sitemap.xml`.

## Running it cheaply

Public pages are the same for every visitor: the session is read in the browser, and Vercel's CDN keeps each page for five minutes (`Vercel-CDN-Cache-Control` in `next.config.js`). Most visits therefore run no code. Keep it that way: a public page must not read cookies or the session on the server. Personal things (the account menu, the watchlist button, the AI summary) fill themselves in from the browser.

For a small customer base, start with:

| Service | Plan | Monthly |
| --- | --- | --- |
| Vercel | Hobby while everything is free; Pro before you take the first payment, because Hobby is for non-commercial use | $0, then $20 |
| Supabase | Free until you have paying users, then Pro for backups | $0, then $25 |
| Upstash Redis | Pay-as-you-go | a few dollars |
| Groq (AI) | Free tier, with the fallbacks in `lib/ai/models.ts` | $0 until the assistant is busy |
| Resend (email) | Free (100 emails a day), then Pro above about 100 subscribers | $0, then $20 |
| Domain | `.in` or `.com` | about ₹100 |

That is a few dollars a month while everything is free, and about $20 to $70 (₹2,000 to ₹6,000) once you charge, before the market data licence (item 3 above). GitHub Actions, which builds the market data and the posts, is free for a public repository. The AI assistant is the cost that grows with users; it is login-only with daily limits per plan.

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
