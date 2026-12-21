# Launch checklist

For posts, budget and ads, see [MARKETING.md](MARKETING.md).

## Before you publish

1. **Cache:** the Upstash address in `.env.local` no longer resolves. Create a new Redis database and update `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` locally and in Vercel. Check whether Vercel uses the same address. Without Redis the site is slow and the daily limits on AI tools do not apply.
2. **SEBI:** get a securities lawyer's view before promoting the site. Scores, "Positive/Caution" signals, AI bull/bear price scenarios and broker targets may count as research that needs Research Analyst registration. A disclaimer does not settle this.
3. **Market data:** prices come from Yahoo Finance and NSE public pages, without a commercial licence. Check the terms or move to a licensed feed before charging money.
4. **Scheduled jobs:** call these with the header `Authorization: Bearer <CRON_SECRET>`. Each is safe to run again.

   | Job | When | Without it |
   | --- | --- | --- |
   | `/api/cron/warm-universe` | Hourly in market hours, once after close | The first visitor waits while figures load |
   | `/api/cron/warm-technicals` | Hourly in market hours, once after close | No scans, map, market health or strength ratings until someone waits for them |
   | `/api/cron/warm-statements` | Weekly | Statements, health scores and the growth a price assumes get old |
   | `/api/cron/guidance?limit=40` | Hourly | New call transcripts are not read |
   | `/api/cron/crawl-news` | Hourly, until midnight | News goes stale, and announcements are missed. NSE's feed only holds one day, so a missed day cannot be recovered |

5. **AI models:** providers retire models without warning. Run `npx tsx scripts/check-ai.mts` monthly.
6. **Grievance contact:** set `NEXT_PUBLIC_GRIEVANCE_OFFICER` to a real person's name.
7. **Database:** run every file in `supabase/migrations/` that production does not have yet, including `0044_filing_alerts.sql`.
8. **Domain (recommended):** buy one, add it in Vercel, set `NEXT_PUBLIC_SITE_URL` to it, and add `https://<domain>/auth/callback` to Supabase's redirect URLs. `stockaar.in` was unregistered on 19 December 2026.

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
