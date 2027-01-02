# Progress Log

Track what's built, what's deployed, what's pending. Update after each work session.

## Week 1: Foundation ✅
**Status**: complete
- [x] Next.js 14 + TypeScript + Tailwind scaffolded
- [x] Supabase client + server + middleware helpers
- [x] DB schema (profiles, watchlist_items, alerts, alert_history) with RLS + auto-profile trigger
- [x] Upstash Redis wrapper
- [x] Upstox API wrapper (cached, 60s TTL)
- [x] Landing page (hero, features, pricing)
- [x] CLAUDE.md, ARCHITECTURE.md, CONVENTIONS.md, PROGRESS.md

**Verified working**:
- [x] Landing page renders at http://localhost:3000

## Week 2: Auth + Watchlist ✅
**Status**: complete
- [x] Signup/login/signout server actions with `useFormState` error display
- [x] OAuth callback route
- [x] Email confirmation flow (`/auth/check-email`)
- [x] Authed `(app)` layout with redirect-if-unauth
- [x] Header with nav + sign out
- [x] Watchlist page with live prices + plan-aware limits
- [x] `POST /api/watchlist`, `DELETE /api/watchlist/[id]`
- [x] `GET /api/stocks/search` (60 NSE symbols seed)
- [x] AddStockForm with autocomplete
- [x] WatchlistTable with live prices + remove
- [x] Diagnostic endpoints: `/api/health`
- [x] Yahoo Finance fallback when Upstox 401/missing (lib/upstox.ts)

**Verified working** (2026-05-22): TCS shown at ₹2,317.30 (+1.49%) via Yahoo.

## Week 3: Market Dashboard (in progress)
- [x] `lib/market.ts` — index quotes (Nifty 50, Sensex, Bank Nifty) + top movers
- [x] Dashboard page with index cards, gainers/losers, market-open indicator
- [x] Stock detail page `/stock/[symbol]` with stats grid
- [x] AddStockDetailButton component
- [x] Watchlist symbols now link to stock detail
- [ ] Optional: most-active by volume
- [ ] Optional: sector performance grid

## Week 4: Alerts ✅
**Status**: complete (cron will activate on Vercel deploy)
- [x] Alerts page UI with hero, plan-aware counter, market-open chip
- [x] AlertForm with symbol autocomplete + above/below + target ₹
- [x] AlertsList with status pills + remove
- [x] `GET/POST /api/alerts`, `DELETE /api/alerts/[id]`
- [x] Resend email wrapper + branded HTML template (`lib/email.ts`)
- [x] `/api/cron/check-alerts` (service-role, market-hours guard, dedup quotes, writes alert_history, sends email)
- [x] `vercel.json` cron: `*/5 4-10 * * 1-5` (UTC ≈ 9:15–15:30 IST)

## Week 5: Razorpay Subscription ✅
**Status**: complete (test mode — switch keys + verify webhook URL before launch)
- [x] `lib/razorpay.ts` — client, plan map, webhook signature verify (timing-safe)
- [x] `POST /api/razorpay/create-subscription` (creates sub, stores sub_id)
- [x] `POST /api/razorpay/cancel` (cancel at cycle end, retains access)
- [x] `POST /api/razorpay/webhook` (service-role, handles activated/charged/cancelled/halted/paused)
- [x] `CheckoutButton.tsx` — loads Razorpay checkout.js, opens modal, refreshes on success
- [x] `CancelButton.tsx` — two-step confirm
- [x] Rewrote `/account` with hero, plan card, upgrade tiles (gradient-border on annual)
- [x] Plan gating already enforced in `/api/watchlist` and `/api/alerts` (max from PLANS)
- [ ] Razorpay live keys + webhook URL `https://<domain>/api/razorpay/webhook` (post-deploy)

## Week 6: Polish + Launch (in progress)
- [x] Uniform UI sweep (2026-05-23): created `components/StockGrid.tsx` (card grid with gradient accent bar + hover shine + signal chip + 52W bar + scorecard progress) and swapped into `hot-stocks` and `anomalies` pages
- [x] Dashboard polished — indices + movers re-themed with `surface`, gradient bar, magnitude meters, ring chips
- [x] Sectors grid — gradient accent bar + Avg Score gradient progress + "Open sector →" CTA
- [x] Calls page — feeds `sector` into logos for tinted gradients via CallsGridLazy
- [x] Screener page rebuilt as live, game-like (`components/ScreenerControls.tsx`): URL-as-state with 220ms debounce + `useTransition`, 6 presets (Value/Growth/Quality/Momentum/BUY/Beaten down), pillar+val+quality+growth+tech slider rail with sticky pending pulse, active filter pills with × remove + Reset all, big animated MatchCount with color-shifting gradient bar (danger→warning→brand)
- [x] Demo newsletter endpoint `app/api/admin/demo-newsletter/route.ts` — Bearer-auth or NODE_ENV bypass, builds the same HTML brief with a yellow "Demo preview" banner
- [x] Sent first demo email via Resend (id `77ca94da-7823-4aca-b773-dcba3ef21d76`) to the founder's inbox using a test key (removed; keys live only in `.env.local`) from `onboarding@resend.dev` (bypassed dev server because RESEND_API_KEY in .env.local is still empty)
- [x] Newsletter template upgrade (2026-05-23): richer hero, scorecard CTA blocks, Pro upsell card, social proof strip, secondary "Try the screener" + "Should I Buy" CTAs — shared by both demo and cron route
- [ ] Loading states, empty states, error boundaries
- [ ] SEO meta tags + sitemap.xml + robots.txt
- [ ] OG images for landing + pricing
- [ ] Privacy Policy, Terms, Refund Policy pages (Razorpay requires)
- [ ] Sentry integration
- [ ] Domain + SSL on Vercel
- [ ] Razorpay live keys + webhook URL (post-deploy)
- [ ] Should-I-Buy enhancement (PositionSizer, RiskProfileToggle, VerdictGauge, Bull vs Bear)
- [ ] Persist `RESEND_API_KEY` + real `EMAIL_FROM` (verified domain) into Vercel env
- [x] Tighten cron `isAuthorized` (now `isJob`, 2026-12-28)
- [ ] Soft launch: post to Twitter, r/IndianStreetBets, IndieHackers

---

## Post-MVP backlog (Phase 2)
- Daily newsletter automation
- Screening tools (P/E, dividend yield, market cap filters)
- Sector performance tracker
- Historical price charts (Upstox candle endpoints)
- Mobile responsiveness polish
- Educational blog
- Affiliate / referral program
- Telegram alert delivery (alternative to email)

---

## Decisions log
- **2026-05-22**: Locked stack (Next.js, Supabase, Upstash, Razorpay, Resend). Bootstrap budget.
- **2026-05-22**: No buy/sell recommendations in MVP (SEBI). User handles license separately.
- **2026-05-22**: Pricing — Free (3 stocks/alerts), Pro ₹299/mo, Annual ₹2999/yr.
- **2026-05-22**: Quote cache TTL = 60s (balance freshness vs Upstox rate limits).
- **2026-05-23**: Uniform UX standard locked — surface card + 1px gradient accent bar (left) + hover shine + ringed chips + gradient progress bars. Applied across calls/hot-stocks/anomalies/dashboard/sectors/screener.
- **2026-05-23**: Screener interaction model = URL-as-state + debounced router.replace + useTransition, not form-submit. Filters live-update; back/forward works. Presets are exact-match (params equality).
- **2026-05-23**: Newsletter is product's #1 acquisition surface — every email carries an upsell strip (Pro features), a "Should I Buy" CTA, and a "Try the screener" CTA. Demo endpoint exists so any prospect can request a preview before subscribing.
- **2026-12-20**: The 23 May card style (accent bars, shine, gradients) is retired. The site is flat and table-first. Rules are in `app/globals.css`.
- **2026-12-20**: The product's idea is "stock research that shows its working": every rule is written out, and price scans show what happened next, including when the answer is "no better than any stock".
- **2026-12-20**: Market pages stay open without a login. Personal pages and AI chat need one.
- **2026-12-20**: Announcements come from NSE's public RSS feed. NSE's website refuses automated requests, and we do not work around that.
- **2026-12-20**: Management guidance is read from call transcripts first. The job used to take filings newest first and spent itself on meeting notices, leaving 29,000 unread.
- **2026-12-20**: Comparisons with a sector are two bars and a sentence ("You pay ₹48 for every ₹1 of yearly profit"), not a plot of every company.
- **2026-12-21**: Earnings call summaries: the model writes headline-length lines, but each must cite sentences that contain its figures, and the reader sees those sentences. Tone and result grades come from fixed rules.
- **2026-12-21**: The tab icon is the marigold क of the wordmark on its own, drawn as an outline so it looks the same everywhere.
- **2026-12-24**: Phones come first. Pages stay under about 2,400 px on a desktop and 4,000 px on a phone; anything longer goes into tabs or a row that slides sideways. Strips of dots gave way to plain bars.
- **2026-12-24**: The home page opens with every covered company as one dot, and the dots move to answer a question. A returning reader gets their own most-used tool first, then one they have not tried. This is worked out in their browser, so pages stay the same for everyone and cost nothing extra to serve.
- **2026-12-24**: Every page ends with the same piece: what to open next and what it says today, the company in hand, and five steps from the market to a decision. Every chart draws itself once, from one shared set of classes.
- **2026-12-24**: Prices on every open page follow one shared file that is refreshed at most once a minute for everyone, held in server memory and the CDN. It uses no Redis, so more readers cost next to nothing extra. Digits turn over when they change; sorted rows glide; the logo travels with you to the company page.
- **2026-12-24**: Sections can be changed from wherever the reader is. The tabs at the top were out of the thumb's reach and showed five of ten on a phone, so phones have them in a bar at the foot of the screen, and each section ends with the next. The bar replaced Watchlist, Alert and Share as three wide buttons: the first two are icons in it, and Share stays at the head of the page.
- **2026-12-25**: Each company has a thirty-second story: the same hundred dots become its year, profits, sales, owners and six answers, each under a sentence worked out from the figures. No model writes any of it, so it costs nothing to make, and the CDN keeps each for an hour. Twelve run each day at `/watch`, with an end.
- **2026-12-25**: The ownership source's "public" includes companies and holders of shares listed abroad, so the owners section says Public, not Individuals. A jump of more than six points in one quarter is treated as a change of heading, not of owners (ICICI Bank, March 2026).
- **2026-12-25**: Compared page by page with Trendlyne, Tijori, Screener, StockScans, Tickertape and Stockkar. Added what they had and we did not: fund flows, futures and options, NSE's watch lists, world markets and baskets you build yourself. Left out for now: mutual funds and US stocks (each a product of its own), backtesting, alerts on scans (needs a table), and foreign flows by sector (NSDL's site refuses our requests, and we do not work around that).
- **2026-12-25**: Foreign funds' index bets are shown with their record since 2016, which says they have told us almost nothing: the Nifty was higher three months later 67% of the time after weeks like this one, and 68% after any week. The page says so.
- **2026-12-25**: Three small NSE files after each close feed `/flows`, `/futures` and `/warnings` (`lib/futures-days.ts`, in the same job as prices). `npm run futures` rebuilds the copies that ship with the app. NSE's page for what funds bought and sold has the latest day only, so that history grows from 24 December 2026.
- **2026-12-25**: `/2026` is worked out from the prices we hold, which reach back 252 sessions. Run `npm run year -- 2026` in the first days of January 2027 and ship `lib/year-films.json`, or the page will lose its data soon after.
- **2026-12-25**: The Price section of a stock had grown past 5,000 px on a phone with the futures card. Four of its cards now sit in one row that slides, and the futures card is two bars and a range instead of 24 columns. Nine company icons that were blank or WordPress's own were dropped, so those companies show their initials.
- **2026-12-25**: A reader said the search bar grew when the site was opened as an app on an iPhone. The box used 14 px text, and an iPhone zooms into any box under 16 px. All typing boxes are 16 px on touch screens now. The offer to install used to wait for six pages and then hide for two months after a no; it now follows the times in `lib/install.ts`.
- **2026-12-25**: Stockaar became Bazaardots. The new name says what the app does: it joins the dots of the market, and draws most things with them. The site address, the contact inbox, the repository and the keys saved in browsers keep the old name until the domain is live.
- **2026-12-26**: Company stories, each its own, with a voice. The five fixed pictures became a choice of twelve kinds, picked by what is unusual about the company (over 100 different orders across 750 companies), with key figures written in dots (`lib/dot-type.ts`). A voice reads them on request. Fixed on the way: stories stood still under "less motion", which battery saver switches on; one that failed to load left the reader stuck; loss-making companies had two pictures fewer; on short phones the picture sat under the tab bar, so it now fills the screen; and the latest session is in the price picture the same evening.
- **2026-12-26**: Connect the dots (`/dots`). Every company sits in the middle of its own web of owners, groups, themes and trades; tapping a circle spreads its companies out, and tapping one of them glides it to the middle. A daily pair to connect (three or four links apart, the same for everyone, with hints, a run of days and a result to share), a free walk, and the shortest way between any two companies. It is on the home page, in the row of circles, on every stock page and in the menu. Solving either daily game, or adding a stock to the watchlist, sets off a few dots. `scripts/check-links.mts` checks the links, the shortest ways and 120 days of puzzles.
- **2026-12-27**: Went through StockScans' notes for October to December. Three of their additions were worth having and are built our own way: a portfolio from the broker's file, next steps with counts in the screener, and lists shown as charts, with seven well-known investors' rules. Theirs keeps the portfolio on its servers and behind a login; ours never leaves the device, so it needs no login, no table and no running cost. Left out: monthly fund holdings and live call audio (paid data), WhatsApp alerts (paid per message).
- **2026-12-27**: The Nifty 50's sector weights were typed in by hand and had gone stale (IT at 13.5% against NSE's 7.9%). They are now worked out from company values less promoters' stakes, and come within two points of NSE's own fact sheet. The Portfolio Doctor uses them too.
- **2026-12-28**: Accounts reviewed against OWASP ASVS 5.0 and Supabase's guide for Next.js. New: password reset, resending the confirmation, changing password and email, two-step login, log out everywhere, a leaked-password check, limits on every login step, a content policy, and migration 0045. Only the server talks to Supabase now. `npm test` includes three new checks that act as a visitor, as two people after each other's data, and as another site. A bot check was left out: it would add another company's script to the login page, and the limits cover what it would.
- **2026-12-28**: Made for you (`/you`). The app now learns from what each person opens, holds and picks, and turns it into lists, comparisons and a daily round. It is counting, not a model: a trait is claimed only when it is much more common among theirs than among all 750 companies. All of it happens in the browser, from one shared file of 87 KB, so it adds no cost per person and nothing about them is sent. People can switch off anything it got wrong, or clear it. The same knowledge marks companies on stock pages and in every list.
- **2026-12-28**: Pick blind fills that page for someone new: five pairs of companies by four figures and no names, each ahead on two, so there is no right answer. To watch once the site is live: whether people come back for it, and whether "Your kind" gets used.
- **2026-12-28**: Mutual funds, which were left out on 25 December, are in: 2,118 schemes from AMFI with prices back to January 2013. The point of difference is what a real SIP became, beside a plain Nifty 50 index fund and the middle fund of its kind, and direct against regular in rupees. Three schemes are left out because AMFI lists no matching price. No overlap tool, because each house publishes its holdings in its own file.
- **2026-12-28**: Building the fund prices showed how much raw data needs checking: unit splits that looked like 90% falls (one in a month banks rose 14%), merged schemes carrying another scheme's past, and one direct plan filed as paying out. `scripts/check-funds.mts` now compares every five-year return with AMFI's own.
- **2026-12-28**: The two old calculators became 46 on one shared screen. Tax follows the rules for 2026-27, small-savings rates are those of October to December 2026.
- **2026-12-28**: Today's cards and an app that adapts. Eight quick guesses a day, played by dragging across dots, picking one of two or swiping, and a learner in the browser that also moves the next steps, the daily circles and the desk. A favourite topic fills up to half of a hand. The home page lost a section for returning visitors to make room. To watch once the site is live: how many finish the eight, and whether anyone switches the learning off.
- **2026-12-29**: The phone app, gone over screen by screen. Search sits in the middle of the bar at the foot, the page title and a company's price move into the header as you scroll, choices slide in one row, and long introductions are two lines. A watchlist no longer needs an account: it is kept on the phone. The offer to install shows the steps as a small moving phone, for each iPhone browser. An installed iPhone app can be pulled down to refresh.
- **2026-12-29**: After the close, Yahoo's quote for the Sensex goes back and forth between the closing figure and the last price before the closing trades, with the same time on both. The bars before 15:30 never change, so a figure equal to the last of them is the early one (`closingLevel` in `lib/market.ts`); it is asked for again until the other one appears. From half past four the closing figures are kept until the market opens. Sixty companies were checked the same evening and did not have the problem.
- **2026-12-29**: By ten in the evening that quote had only the early price left, and a marketing run from an older branch, which shares the store, saved it over the right one. So the closing figures now have a storage name older code does not know, a figure that is not known to be the close never replaces one that is (`bestOf`), and the evening job that reads NSE's files catches them even if nobody visits.
- **2026-12-29**: The phone laid out again around what a thumb reaches. Five fixed places at the foot, with Explore in place of the long menu: 58 tools under eight plain jobs, each with a line on what it is for, and on a company's page everything that can be done with that company. The home page shows the same eight. Account, text size and colours moved to one panel. Small text is a step larger, touch areas are 44 px, every page can skip its header, and pages were checked for clashing words at 320, 360 and 390 px, the last also with the largest text.
- **2026-12-30**: How the site looks on Google. A day after opening it comes first for "bazaardots", with ten or more pages listed, but without its name and icon, and Google's summary takes the name for a misspelling. The logo was read as "bazaardts", because the o is a drawn dot, and it linked to the dashboard; both are put right. The facts for search engines now name our profiles and say what the site is not, the About page answers the first questions about the name, and seven main pages have shorter titles. "Market" at the top of a computer screen opens the same page as on a phone.
- **2026-12-30**: The stories on the site are told by Siddhant, the voice of the videos, instead of whatever voice a phone happens to have. The model is far too slow to speak on the spot, so his sentences are recorded beforehand on GitHub's machines and served as small files. To keep that to about 3,400 sentences for all 750 companies, he rounds figures ("about 50 percent") while the screen stays exact, and shares his sentences between companies; names, businesses and plans are recorded one by one. A weekly job adds what is new. The device's own voice is gone. How it works: `docs/VOICE.md`.
- **2026-12-30**: The turn of the year. The 245 market days of 2026, green when the Nifty rose, spell out the year, go up as fireworks and land as 2027's 251. A tap on the old year names the day, on the new one it lights the sky, and whoever has it open at midnight sees it happen. `/wish` is the same as a greeting to send on WhatsApp. It shows itself for a week and needs nobody to switch it off.
- **2026-12-30**: One refresh after the close got prices for the last 30 of 750 companies only (Yahoo is asked for eighty at a time, and every full batch failed) and was stored over the good list. The picture of every company on the home page went missing, which left its right half empty, and so did the kites and the day's moves in the scans. Batches that fail are now asked for once more, a list with prices for fewer than four in five companies is never stored over an earlier one, and one that is already stored is mended before the page is built (`mend` in `lib/universe.ts`). Without prices the picture still draws everyone by size and says nothing about the day.
- **2026-12-30**: The year film stops at the last day that both the shares and the indices have. NSE publishes the shares first, so for some hours every evening the film said "up to 30 December" beside a Nifty figure of the 29th. The final figures of a year are recorded on the evening of 31 December (`voice.yml`), and the next build of the site picks them up.
- **2026-12-30**: The page offers Google a PNG icon in place of an SVG, a type Google does not show. The footer is kept out of Google's descriptions, where it had stood in for the ones written for `/week` and `/watch`. X and the new Facebook Page joined the profiles in the footer and in the facts for search engines.
- **2026-12-31**: The IPO corner has a page of its own (`/ipos`). The old one, a tab of the calendar, was wrong in four ways: "Rs.100" was read as ₹0.1, the number of shares was shown as rupees, "open" was stored and so stayed on after an issue closed, and dates fell a day early. The new one is read from NSE's list, each issue's own page and the daily price file. It opens with the last hundred listings over and under the price people paid, first at the end of day one and then now. No grey market prices, since nobody publishes them officially. None of these companies has a stock page here yet, so each gets one line on what stands out about it. A page per IPO would be the next step, since that is what people search for.
- **2026-12-31**: Every page gone over on a phone, about eighty of them, and the flat ones given a picture that says something: movers, unusual activity, sectors, big investors, announcements, all stocks, indices, scan match, the screener, the results calendar, both compare pages, stock check, portfolio doctor, talked about, guides, pricing, about and the page for AI assistants. Most share one part, the same dots asked several questions. Two sentences were wrong when first read against the data and were changed: 158 announcements counted as trouble are nearly all routine tax orders and court notices, and two kinds that tie were called the most. All stocks went from 6,600 to 3,300 px on a phone, with every company still linked from it.
- **2027-01-02**: A page for every IPO (`/ipos/<name>`). None of the 222 companies NSE listed in the past year is among our 750, so until now they had no page here and could not be found. Each page opens on what ₹100 became, followed dot by dot from the day it was paid. They are in the search, the sitemap and the share pictures. NSE files the extra days for taking bids back as a second issue, which had counted one company twice; withdrawn and postponed issues are left out too.
- **2027-01-02**: A company's page is one scroll. It had ten tabs, and a reader said nobody would open them one by one. All ten sections now stand under one another, 27 screens of a phone at first and about 20 once the deeper tables went into folds that say what they hold. The bar at the foot still names the section being read and jumps to any other. Pages that offer a choice, such as movers, keep their tabs.
- **2027-01-02**: Explore was a tab list too, with seven of its eight jobs out of sight. Now all eight are cards with a small drawing and a few of their contents, and one opens under its row like a folder. A box finds a tool by the words people use (FII, F&O, heatmap, XIRR), which the main search now knows as well.
- **2027-01-02**: Alerts also come as notifications on phones and computers, beside the email. A rival sells WhatsApp alerts at ₹1,499 for three months; these cost nothing to send, because every browser maker runs a free service for it (Web Push) and passes the message on without being able to read it. Offered where alerts are set and when the first one is saved, and the browser asks only after a tap. Three choices worth knowing. An iPhone allows this only for a site on its home screen, so there the offer leads into the install steps. What a notification says is a fixed sentence, because it is read at a glance with no disclaimer beside it, and a headline that urges a trade is replaced by "a new headline". A browser belongs to whoever turned it on last, and logging out ends it, so that a shared phone does not show somebody else's alerts. Supabase is ending the habit of giving new tables to the server by itself, so change 0047 asks for that in words; later ones should too.
- **2027-01-02**: Filing and news alerts cover evenings and weekends. The job stopped at 3:23 pm and asked NSE for the current day only, so whatever a company filed after that raised no alert, and nor did weekend news; on Friday 1 January, 142 of NSE's 316 announcements came after 4 pm. It now runs every half hour from 8:38 am to 9:08 pm every day, every quarter of an hour while the market is open as before, and reads a day back each time. Prices, moves and volume are still looked at only while the market is open. Nothing is sent at night, since it may ring a phone: what comes later is told at 8:38 the next morning, several filings of one company as one message. Three older faults came to light and are put right, because each would have lost a filing or told it twice. A filing that came within six hours of another alert was marked as handled and never told; it now waits for the end of the pause. Somebody with two alerts on one company was told of each filing twice. And an alert was written down only after it was sent, so a run that was cut off, or started twice, told it again. No extra cost: one request to NSE a run, and the model reads each filing once. The Alerts page says when it really checks, and opens with the company somebody came from already filled in, also for names such as M&M. There, typing over the company now lets go of it, so that an alert is never saved for another one than the box shows.
- **2027-01-02**: News no longer silences a price alert. After any message an alert was quiet for six hours, whatever the message was about, and a new alert watches price, news and filings together. So news from the night, told at 8:38 am, held back the price until 2:38 pm, and a price that was reached and came back in between was never told. The pause is now counted separately for what moves with the market and for what is read. News at 8:38 and a price at eleven both arrive, results in the evening no longer wait because the price was reached that afternoon, and a price that stays past its level is still told once in six hours. An alert can therefore send two messages in six hours where it sent one. On a phone the second would have taken the place of the first while that was unread, so the two now stand side by side. No database change, and at most one more question to the database per hundred alerts that told something lately.
