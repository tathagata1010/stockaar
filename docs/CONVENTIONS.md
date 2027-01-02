# Conventions

## TypeScript
- `strict: true`. No `any` unless interfacing with untyped library.
- Path alias `@/*` for project root.
- Prefer `type` over `interface` unless extending.

## React / Next.js
- **Server Components by default.** Mark `"use client"` only for: forms, hooks (`useState`, `useEffect`), event handlers, browser APIs.
- Server Actions over API routes for form mutations from same-origin UI.
- API routes (`app/api/*/route.ts`) for: webhooks, cron, third-party callbacks, non-form mutations.
- One default export per page/route file.
- Co-locate small components; promote to `components/` when reused.

## Supabase
- Only the server talks to Supabase (`lib/supabase/server.ts`). The session cookie cannot be read by scripts, so there is no browser client; a page asks `/api/me`, `/api/watchlist` and so on.
- **Never** use the service role key in user-facing code. Jobs, the Razorpay webhook and admin scripts may. The few other files that need it, and why, are listed in `scripts/check-security.mts`; adding one fails the test until it is listed.
- RLS decides who reaches a row. Every personal table also has the `second_step` policy, so a login that has not given its two-step code reaches nothing.
- A new personal table needs policies for each thing people do with it (`to authenticated`, with `(select auth.uid())`), only the grants it uses, the `second_step` policy, a size limit, and its cases in `scripts/check-database-rules.mts`.
- Always handle the `error` from Supabase calls.

## Database
- Snake_case column names.
- Every user-owned table has `user_id uuid not null references auth.users(id) on delete cascade`.
- Every table has `created_at timestamptz not null default now()`.
- Enable RLS on every table before writing policies.
- Use `gen_random_uuid()` for PKs.

## API Routes
- Return `Response.json({ data })` on success.
- Return `Response.json({ error: "..." }, { status })` on failure. Status code carries semantics.
- Validate input with `zod`.
- A personal handler starts with `const me = await requireUser(request); if (me instanceof NextResponse) return me;` and uses `me.supabase`. Return `failed()` and `NOT_FOUND()` from `lib/api.ts`, never the database's own message.
- Plan gating: read `profile.plan`, compare against `PLANS[plan].maxX`.

## Stock Data
- Always call `getQuote()` / `getQuotes()` from `lib/upstox.ts` (filename kept for import stability — wraps Yahoo Finance v7 bulk + v8 chart fallback).
- Quote cache TTL = 60s. Don't change without reason.
- On upstream failure → log, return null, UI shows "data unavailable".
- Symbols are uppercase (`RELIANCE`, not `reliance`).

## One place for each rule
- A scan: `lib/scans.ts`. If it uses only prices, put its test in `lib/price-rules.ts` and it gets a track record by itself.
- A screener filter: `lib/screen.ts`. The page, the typed search, the connector and the saved scans all read it.
- A suggestion for narrowing a list: one line in `IDEAS` in `lib/screen-next.ts`. It is run before it is shown, so its count is always true.
- A named investor's rule is a scan in the group "Investors". Its `leaves` must say what the original asks that we cannot check. Never say or imply that the investor picked a stock.
- What someone holds stays on their device: `components/holdings/store.ts` is the only place that reads or writes it. Never send it to the server, a log or a model without a tap that says so (the Portfolio Doctor).
- The same goes for what someone opens, reads and picks: `components/you/store.ts` is the only place that reads or writes it, through `change()`. Use `useTaste()` for anything personal on a page, and show nothing until it returns something: the page itself must be the same for everyone.
- A trait in `lib/taste.ts` must be a filter of the screener. Add new ones at the end of `TRAITS`, with a `group` when it says much the same as another. Say "alike", never "better" or "recommended".
- Splits, bonuses and dividends: `lib/payouts.ts`, from NSE's list, kept current by the daily price job. `npm run payouts` rebuilds the copy that ships. Yahoo's history misses a split and a bonus on the same day.
- What share of the Nifty 50 a sector has: `npm run weights`, after NSE changes the index in March and September. Never type these in by hand.
- Which company a headline is about: `lib/mentions.ts`.
- A theme or business group: one entry in `lib/themes.ts`. The page, filter, typed search, connector and sitemap follow.
- A figure people can use in their own rule: one entry in `FIELDS` in `lib/formula.ts`.
- What management said: never store words a model wrote. `lib/guidance/transcripts.ts` lets it pick sentence numbers only, and copies the quote from the filing.
- Quote only management. `lib/guidance/speakers.ts` works out who is speaking on a call; an analyst's figure is often a guess or about something else, so it must never appear as the company's. After changing the reading rules, run `npm run concalls -- --all`.
- A line in a call summary is kept only if its amounts appear as whole numbers in the sentence it cites and the two share a subject (`amountsIn`, `onSubject` in `lib/guidance/concall.ts`). A wrong sentence number is put right when another sentence proves the line, otherwise the line is dropped. Loosen these only after reading a hundred real lines.
- Many companies file a one-page letter that links to the transcript on their own website. `fetchTranscript` in `lib/guidance/pdf.ts` follows it, and accepts a document only if it reads like a call and is dated within two months of the letter.
- When no model answers, a call stays unread until the next run. Never show an older call in its place: "it had a call but the site says it did not" is the complaint this rule comes from.
- "Raised", "cut" and "kept" come from `targetChange`, never from the model, which only says which earlier target a line belongs to. Both figures need the same unit, year and subject; otherwise no label is shown. A scan and the marketing posts count these labels.
- The guidance job rereads one older day of NSE filings on every run, so it repairs gaps of up to three weeks. After a longer outage, run `npm run filings -- <from> <to> --save`, then `npm run concalls` and `npm run documents`.
- After each results season, run `npm run concalls` to summarise every company's newest call. It can be stopped and restarted, and keeps a line only when its figures appear in the sentences it cites. The hourly guidance job summarises calls filed after that.
- Public pages must be the same for every visitor: never read cookies or the session on the server in a public page or a layout above one. The CDN caches them (`next.config.js`); per-person parts read the session in the browser (`components/useSession.ts`). Personal pages are listed in `PUBLIC_PAGES`' exclusions.
- Peers come from `lib/peer-group.ts`: NSE's basic industry, then its broad industry, never a whole sector when NSE's classification covers the company. When no group is big enough, say there is no fair comparison. Refresh `lib/industries.json` with `npm run industries` when companies are added.
- Press releases and presentations: `npm run documents` summarises each company's newest ones into `lib/doc-notes-seed.json`; the hourly guidance job adds new filings. A point is kept only when its figures appear in the lines it cites.
- Results in plain words (`lib/results-in-words.ts`) are fixed rules over the reported figures. Do not hand them to a model.
- Dividend yield is what was paid in the past twelve months over the price (`paidYield` in `lib/fundamentals.ts`). Yahoo's own yield fields are wrong for some companies.
- Quarterly and yearly sales and profit come from what the company filed with NSE (`lib/filed-results.ts`); Yahoo's are sometimes wrong and only fill gaps. A share of a total is shown only when every part of it is known.
- Filings contain slips. `fixUnits` in `lib/filed-results.ts` corrects a filing typed in lakh instead of crore, but only when sales and a steady cost are both off by the same unit; `quartersWithin` works out a quarter filed only as a half-year. A year NSE never published in readable form stays missing: bars stop at the gap and no growth is worked out across it.
- A material price says which way it pushes a company's costs or income, never by how much profit will change. Add a company by hand to `lib/materials.ts` only when its industry says too little.
- An accounting flag is a question, never an accusation. Every rule states its limit on the page, a missing figure is "not known" and never a pass, and lenders are not judged by these rules.
- Owners are joined only when their names hold the same words. Never join names that merely look alike: it would credit one person with another's shares. A private person's single holding is kept out of search engines (`mayBeListed`).
- Promoter buying counts only trades on the exchange. Companies write "open market" for takeovers and family transfers too, so `promoterNet` drops purchases above 5% and never reports more than the change in what all promoters hold. A fund or insurer is never a promoter, whatever its notice says.
- Bulk scripts reach NSE only through `scripts/nse-queue.mts`: it spaces requests out and is shared, so two scripts side by side still ask one at a time. A file that was refused or did not load is left for the next run, never recorded as "nothing filed". Three refusals in a row stop every script for an hour. Never go round a refusal by another address.
- After each results season (mid-February, May, August, November), one after another: `npm run concalls`, `npm run results`, `npm run documents`. After the ownership filings (from the 21st of January, April, July and October): `npm run owners`. Notices by large holders arrive by themselves; `npm run stakes` rebuilds the year. In October: `npm run annual-reports`. Each can be stopped and started again.
- Mutual fund figures come from AMFI only (`lib/funds/amfi.ts`): returns, sizes and benchmarks from its performance report, prices from its daily list, charges from its expense ratio sheet. The daily job refreshes them; `npm run funds` rebuilds the copies that ship. `settle` in `lib/funds/build.ts` evens out unit splits and drops old prices that disagree with AMFI's own return, which happens after mergers.
- A fund page shows and ranks, and never says which to buy. "Beat its index" always says over how long and in which plan, because the direct and regular plans of one fund often fall on different sides.
- Funds are compared only with their own: the same SEBI kind, or for index, sector and overseas funds those measured against the same index (`peersOf` in `lib/funds/view.ts`).
- A calculator is one entry in `lib/calc/` (fields, sums, how it works, what to open next); its page, search entry and sitemap line follow. The sums must be plain functions with a check in `scripts/check-calculators.mts`.
- Every rate and tax rule a calculator uses is in `lib/calc/rates.ts`, with the date it was checked. Small-savings rates change on 1 January, April, July and October: check them then. Tax slabs and limits: after each Budget and on 1 April.
- After changing a data source, run `npm run check:data`. It compares market cap, P/E, ROE and dividend yield with screener.in for 30 companies.
- The name is `APP_NAME` in `lib/constants.ts`; import it and never spell it out. What browsers have saved still starts with `stockaar:`, the first name, so leave those keys alone.
- The logo is `components/Wordmark.tsx`: the o of "dots" is one marigold dot. The icon is a b drawn with dots, the large one in the same marigold. Edit the three SVGs in `public/`, then run `npm run icons`. Never put an SVG in `app/`: the page would offer it to Google, which shows only ICO, PNG and the like beside a result.
- After changing the typed search, run `npm run check:ask`. It asks every model the same ten questions.
- Big data sets built by a job: `lib/snapshot-store.ts`. Change the key's version when the shape changes. When Redis has no copy or is over its limit, pages use the copy in `lib/snapshots/`. A GitHub job (`.github/workflows/snapshots.yml`) publishes a fresh one after each session; `npm run snapshots -- --ship` writes the ones that ship with a release.
- Local development does not touch Redis, so that testing never uses up the free allowance. Set `REDIS_IN_DEV=1` when you need it.
- Day-by-day prices, volume, delivery and index values come from NSE's daily files (`npm run days`, then the site adds each new day itself). Check the date inside a file, not only its name: NSE sometimes serves the day before. A fall that matches an exact unit split is adjusted by `unitSplits` in `lib/stock-days.ts`.
- New listings: `lib/ipos.ts` reads NSE's lists, `lib/ipo-view.ts` says things about them, `lib/ipo-data.ts` keeps them current (the site hourly while bids are taken, GitHub with the other snapshots, the newer copy shown). Never store whether an issue is open: `stageOf` works it out when it is looked at. Gains are against the price paid, with later splits undone. No grey market prices. `npm run ipos` rebuilds the year that ships with the app.
- The change on an index comes from Yahoo's stated previous close or NSE's own file, never from the last two points of a chart: Yahoo leaves days blank.
- Use of the tools is counted in the browser only (`lib/usage.ts`). The desk on the dashboard (`components/desk/`) puts the most used tool first and suggests what goes with it (`lib/journeys.ts`). Nothing about it is sent to the server.
- A new page: add it to one job in `components/nav-items.ts`, with a line of up to 46 letters on what it is for, and to `app/sitemap.ts`. Explore on a phone, the menu on a computer, the footer and the search all read that list. A job holds nine at most (`scripts/check-explore.mts`).
- Logos: run `npm run logos` after adding companies.
- Run `npm test` before pushing. GitHub runs the same checks.

## Formatting / i18n
- Currency: `formatINR(amount)` from `lib/utils.ts`. Never raw `₹${n}`. For reported results use `formatMoney(n, currency)`: Infosys and HCL Tech report in dollars.
- Percent: `formatPct(n)` — handles sign + 2 decimal places.
- Times in UI: IST. Store UTC in DB.
- Use `Intl.DateTimeFormat("en-IN")` for dates.

## Styling
- Tailwind utility classes. Custom CSS only in `app/globals.css` for resets.
- Light is the default theme, and dark must work too. Check both.
- The design rules sit at the top of `app/globals.css`: white cards on warm paper, one simple chart or picture in each, plain words. No gradients, glow or uppercase labels.
- **Motion has to say something.** The dots on the home page move to answer a question, a chart draws itself in the direction it is read, and a section arrives from the side it was swiped from. Nothing moves for decoration, nothing loops for ever, and all of it stops for people who ask for less motion.
- **Charts draw themselves with one small set of classes** (`globals.css`, "Charts draw themselves"): `bar-in` for a bar that runs across (add `from-right` when it runs left), `col-in` for one that stands up (`from-top` when it hangs), `line-in` for a line, `lines-in` on the box around a Recharts chart, `dot-in`, `slide-in` for a marker on a range, `needle-in`, `arc-in`, `tile-in`, `num-in`. Set `--i` to 0, 1, 2 to stagger neighbours. A new chart uses these and adds none. `lib/motion-script.ts` makes a chart further down wait until it is reached; without it the chart is simply there.
- **A link between companies must be on file.** `lib/links.ts` joins two companies only by a group, a theme, a line of work or an owner named in both filings, and `because()` says which in one sentence. Funds that hold nearly everything are left out, and owners few people know are marked `quiet` and kept out of the daily puzzle. Each sort of link has one colour everywhere (`TINT`).
- **The sky at the top of the dashboard is drawn on the page, not in a box** (`components/home/SkyScene.tsx`, sums in `lib/sky.ts`, checks in `scripts/check-sky.mts`). Everything in it is a figure: the sun or moon is where the trading day or the wait stands, the ground is the Nifty's own line, a kite's height is its move. Give it no background colour of its own. It is the one place that moves without being asked: in gusts of about half a minute, only while in sight, and only by transform and opacity.
- **The largest words on a first screen are a finding, not a slogan.** On the home page they say what today's figures show and what is surprising about it (`lib/field-facts.ts`), and the dots beside them prove it (`components/home/MarketField.tsx`, grouping in `lib/field.ts`, checks in `scripts/check-first-screen.mts`). Every number in them is counted, a difference too small to matter is called none, and nothing says why a price moved.
- **A burst of dots is for something won or kept** (`components/anim/Burst.tsx`): a solved puzzle, a stock added to the watchlist. Never for a price.
- **New Year comes and goes by itself** (`lib/new-year.ts`, `components/newyear/`): from 29 December to 5 January on India's clock, a year of market days, one dot each, goes up as fireworks and lands as the next year. `Show` is the only thing that draws fireworks, never in green or red, and rests after half a minute until it is tapped. The holidays of the coming year have to be in `lib/constants.ts` by then, or it says "or so".
- **Moving pictures use one engine.** `DotStage` (`components/anim/`) flies the same dots from one picture to the next; `lib/dots.ts` says where they stand (a line, columns, groups, a ring), and each dot is one real thing: a share, a rupee, a company. `usePlayback` with `PlayBar` runs a picture that plays through time. Each one plays once, can be paused and dragged, ends by itself, and shows its last frame to people who ask for less motion. Put the conclusion in words above it, worked out from the same figures (`lib/story.ts`), and give it a case in `scripts/check-stories.mts`.
- **A story is chosen, not filled in.** `lib/story-pick.ts` makes every picture a company could have (`today`, `what`, `price`, `results`, `money`, `cash`, `debt`, `value`, `income`, `costs`, `owners`, `ahead`), each with a `pull` for how unusual it is. `tell()` keeps the price and the results, adds the two strongest others and opens with the strongest of all. A new picture is one more function returning a `Chapter`; it returns null when the figure is ordinary. The daily riddle uses the plain pictures (`getClues`), so a change here never gives it away.
- **The voice is Siddhant, recorded** (`docs/VOICE.md`): the same man as in the videos, never on until asked for, and no other voice stands in for him. He says whole sentences from a library every company shares, so all he says goes through `script()` in `lib/spoken.ts`, with figures rounded the way people say them. New wording there has to be recorded before it is heard. A picture stays until he is done; pausing, holding, closing or leaving the tab stops him, and he goes on where he stopped. The buttons that open a story call `prime()` first, because phones only let a page make a sound after a tap.
- **A list of companies opens with its shape.** `ColumnSwarm` (`components/anim/`) drops every company into the column it belongs to, largest at the bottom, and a tap names one. Use it above a table, never in place of one. `Reel` (`components/film/`) tells a set of pictures one after another; `Film` puts a company in it.
- **Every page opens with what it adds up to.** One sentence, then a picture that moves to show it, then something to tap, and only then the list. `Regroup` (`components/anim/`) asks the same companies several questions: the dots fly to new columns, a tapped one stays ringed so it can be followed, and the reader's own are marigold. Its sums live in `lib/regroup.ts`, beside the words, so a sentence can never say something the dots do not show. A tie is never called the most, a routine tax order is never called trouble in a sentence, and what is made up is labelled an example. `scripts/check-pictures.mts` holds all of this.
- **Futures and options are read, not promoted.** Every view of them carries `<Losses />`, and says what a reading has been worth in the past, even when that is nothing.
- **No endless feeds.** The daily stories are twelve, and the last screen says so. Nothing starts the next company without a tap.
- **What is learnt stays in the browser and in the open.** `components/learner/store.ts` is the only place that reads or changes it, and no request carries it. Anything new that adapts must do nothing when `on` is false, and must show up in the panel at `/today#learnt`, where it can be corrected.
- **Suggestions move, navigation does not.** The menu, the tab bar and the order of a page's sections are the same every day. Only places made for suggestions change: the cards, the next steps, the daily circles, the desk. Say why something was picked, and keep one place for something new.
- **A guess is never about a price.** The cards ask about results, funds, the market as a whole and sums, never what a share will do, and there is nothing to win. A new card is one entry in `lib/deck-data.ts`. Eight a day, more only when asked for, and no scolding for a day missed.
- **Figures keep up while a page is open.** Every price on screen reads one shared file, `/api/pulse` (`lib/pulse.ts` on the server, `lib/live.ts` in the browser), asked for at most once a minute and only while the market is open, the tab is in front and a price is showing. Use `LivePrice`, `LiveDelta`, `LiveIndex` or `Roll` (`components/anim/`) and pass what the server knew; never start another timer for prices. Only the digits that changed turn over, up for a rise and down for a fall. `PricesAt` says when prices are from, and its dot beats once per new file. Do not re-sort a list because prices moved.
- **Things that change place are seen to move.** `useGlide` (`lib/hooks/`) carries table rows to their new places after a sort, and `Carry` takes a company's logo from the list to the head of its page.
- **A chart's lead line is its conclusion**, not a description: "Over 5 years profit grew slower than sales", not "Average yearly growth". Work it out from the same figures the chart shows, and cover ties, losses and missing years.
- **Every page ends the same way.** `<PageFooter page="…" />` shows the disclaimer, three tools that follow from the page with what each says today, the company last looked at with every tool that takes it along, and the five steps from the market to a decision with this page marked. A new page needs a `PageId`, its three steps in `NEXT` and its place in `ALSO` (`lib/journeys.ts`). Pass `cards` to `NextSteps` when the page has better ones, as the stock page does.
- **A company's name is always a link to `/stock/SYMBOL`.** `StockPeek` opens a small card over any such link when the mouse rests on it. Put `data-nopeek` on a list where that gets in the way.
- **A comparison is two bars, not a strip of dots.** `PairBars` shows this company beside a typical rival, under a headline that gives the answer. Readers could not make sense of dots along a line.
- **Phones first for reading.** Rows swipe sideways (`.swipe`), sections and daily cards turn with a flick (`useSwipe`), and anything tapped is at least 44 px tall. A short link that stands alone keeps its look and takes the class `hit`, which widens the area around it. A chart that reads the finger itself sets `touch-action` or `data-noswipe`.
- **Buttons never pile up on a phone.** A set of choices is a `.rail`: one row that slides under the thumb, and wraps on a desktop. The picked one moves to the middle by itself (`components/PhoneApp.tsx`). An introduction is at most two lines there; put the rest in a `max-sm:hidden` span.
- **Every tool is two taps from anywhere on a phone.** The bar has five places that never move or change: Home, Market, Search, Watchlist and Explore. Explore (`components/shell/Explore.tsx`) opens on eight cards, each with its drawing (`JobDots`) and a few of the things in it; a card opens like a folder, under its own row, and nothing else goes away. `openExplore(job)` opens it on one of them. What can be done with the company in hand is a card of its own (`components/shell/take.ts`). "Find a tool" reads names, lines and `also`, the words people use and we do not (FII, F&O, XIRR): fill it in for a new tool. What belongs to the person (account, text size, colours) is in `YouPanel`, behind the face at the top. Both stand on `BarSheet`, which stops above the bar, makes the page behind it unreachable for a screen reader, and gives the focus back when it closes. Use it for the next one too.
- **Words can be made larger.** Three sizes under "You" change the size of 1rem (`lib/look.ts`), because an app on an iPhone's home screen has no zoom of its own. So measure in rem, never fix the height of a box that holds words, and look at a new page at 360 px with the largest text. Use `text-sm`, `text-xs` and `text-mini`, which are 15, 13 and 12 px on phones, and nothing smaller. Words inside a drawing take `on-chart`. A row of figures takes `figures`, and buttons beside a page title `head-side`: both make room by themselves.
- **For those who listen.** One `main` and one `h1` on a page, no heading level left out (`Panel` is an `h2`), a name on every button that is only an icon, and `#page` on the wrapper that "Skip to the page" jumps to.
- **The name on Google.** Google takes the name above our link from `WebSite` and `Organization` in `app/layout.tsx`, and the pages it lists under it from their titles, headings and the links to them. So a page's title starts with what people call it, in up to 47 letters so that the name still fits behind it, and its `h1` makes sense alone ("Stock screener", not "Build a scan"). The logo links to `/` and spells the whole name. Text that changes by the minute, such as the sky on the dashboard, takes `data-nosnippet`, so the description is shown instead. Our profiles elsewhere are in `PROFILES` (`lib/constants.ts`); check that one is ours before adding it.
- **Search is one tap from anywhere.** Call `openSearch()` (`components/search-open.ts`) inside the tap itself, or an iPhone keeps its keyboard down.
- **Following a company never asks for an account.** Use `FollowStar` or `useFollow` (`components/saved/`). Signed in, it goes to the account; signed out, it stays on that phone (`lib/saved.ts`, the page `/saved`), and moves into an account only on a tap that says so.
- **The offer to install waits for a good moment** (`goodMoment()` in `lib/install.ts`): a company followed, a puzzle solved, a page that helped. It comes at most once a day, then after two, four and seven days (`GAPS`), and shows the steps as pictures for that phone and browser.
- **An alert comes once, and never at night.** The job (`app/api/cron/check-alerts`) reads a day back each time, so a filing made after the last run, or while NSE gave no answer, is found by the next. What was told is known by its hash in `alert_notifications`, per person and not per alert, and is written there before anything is sent: a run may be cut off or started twice. After a message an alert is quiet for six hours, separately for what moves with the market (price, move, volume) and for what is read (news, filings), so neither holds back the other (`lib/alerts/pause.ts`). Which of the two is quiet comes from the rows of `alert_notifications` marked as sent, asked for once a run. In its pause a price is only noted, news is let go, and a filing waits for the end. On a phone the two carry different tags, or a price would take the place of unread news. Nothing goes out between 9:30 pm and 8:30 am (`lib/alerts/hours.ts`), because it can ring a phone. If you change the times in `vercel.json`, change the words on `/alerts` too. `scripts/check-alerts.mts` plays a long weekend through and holds all of this.
- **Notifications are for somebody's own alerts and nothing else.** All go out through `lib/push/send.ts`, which checks before every message that the address belongs to a known push service (`lib/push/address.ts`), and forgets an address its service reports as gone. What one says is a fixed sentence in `lib/push/words.ts` about what happened: never a model's words, never a headline that urges a trade, never the reader's private note, since others can see a locked phone. Ask the browser only from a tap on a button that says what will come. A device's address is never sent back to a page, logged or exported. `scripts/check-push.mts` holds this.
- **Boxes people type in are 16 px on touch screens.** An iPhone zooms the whole page into anything smaller, and the installed app has no way back out. `app/globals.css` does this for every input, select and textarea; do not override it, and do not switch off zooming, which some readers need.
- **The foot of a phone belongs to the phone too.** Anything fixed there adds `var(--safe-b)`, or uses `.above-bar` when it floats over the tabs. What opens over a page calls `useBackCloses`, so Android's back button closes it; a list under a search box ends at `var(--keys, 0px)`, above the keyboard.
- One card answers one question. Use `Panel` (`components/ui/Panel.tsx`), `ViewPanel` when the same thing has a chart and a table, and the small pictures in `components/ui/Visuals.tsx` (`StatTile`, `MoveList`, `CountBars`, `SplitBar`, `Faces`) before drawing a new one.
- **Fonts live in `app/fonts/`** (IBM Plex Sans, open licence beside them) and load through `next/font/local`. Do not go back to `next/font/google`: a build that asks Google fails when Google changes its addresses, as it did on 24 December 2026.
- **A page about one thing is one scroll.** A company or an IPO (`StickyScrollLayout` with `flow`) shows all its sections under one another: nobody should have to open a tab to learn there was more. Each section starts with `SectionHeader`, its main point and its picture, and the deeper answers wait in a `Fold` (`components/ui/Fold.tsx`), a line that says what is inside, with a figure where there is one. Something the reader should worry about is never folded. Nothing a reader needs slides sideways.
- **A page that offers a choice keeps its tabs** (kinds of movers, two calendars): `StickyScrollLayout` without `flow` for a whole page, `Tabbed` for part of one. Tables open with 12 to 15 rows (`ScanTable`, or `MoreRows` and `MoreItems` in `components/ui/More.tsx`). Aim for under 2,400 px on a desktop and 4,000 px on a phone; a company's page is the exception, and folds keep it near twenty screens.
- **Nobody goes back up to choose a section.** `StickyScrollLayout` keeps the row of tabs at the top on a computer, puts the same sections in a bar by the thumb on a phone (`SectionBar`, once the row has scrolled away), and marks the one being read. Without `flow` it also ends every section with the next one and, on a computer, all of them (`SectionEnd`). Give each section an `icon`, a `tint` and a `hint` of four or five words when the page has many. A `Tabbed` list longer than a screen takes `onward` for the same ending. What floats at the foot of a phone screen takes the class `above-bar`.
- A closed tab or fold stays in the page, so search engines read it. Link to it with its id (`/stock/TCS#outlook`, `/stock/TCS#futures`); `useOpenByHash` opens the tab or the fold that holds the target.
- Data colours are `d1` to `d4` (`bg-d1`, `rgb(var(--d-1))`), in that order. Icon tiles use the `--t-*` tints.
- Green and red mean price direction only. The marigold `--mark` colour is only for the logo, the current page and "this one" on a chart.
- A list of stocks people compare is a table: `ScanTable`, with `toolbar={false}` for short lists. A handful of movers is a `MoveList`.
- Use `cn()` from `lib/utils.ts` to merge classes.
- Color palette in `tailwind.config.ts`: `bg`, `fg`, `muted`, `accent` (green), `danger` (red), `card`, `border`.

## Naming
- Components: `PascalCase.tsx`
- Utilities/lib: `camelCase.ts`
- Routes: `kebab-case/` directories
- Constants: `UPPER_SNAKE_CASE`
- Database tables: `snake_case` plural

## Being passed on
- **Wrap every page's metadata in `preview()`** (`lib/seo.ts`). It gives the link its own title and picture in a chat. Without it a link shows the general words of `app/layout.tsx`.
- **A new page needs a line in `lib/card-lines.ts`**, or a card of its own in `lib/cards.ts` when it has a figure worth leading with. `scripts/check-cards.mts` fails without one.
- **`/card?of=<path>` takes a page, never words.** Whatever a picture says is worked out on the server, so nobody can have their own words drawn under our name. Keep it that way.
- **Share with `<Send>`** (`components/share`), and nothing else. It shows what will be sent, puts WhatsApp first, and tags the link with `via=`.
- **Count places, not people.** `count()` takes a channel and a sort of page. Never a symbol, a name, an amount or an email.

## Comments
- Default: none. Code should be self-explanatory.
- WHY-comments only: workarounds, non-obvious constraints, SEBI/legal notes.
- Mark TODOs with the week: `// TODO Week 4: ...`

## Error handling
- Don't `try/catch` to swallow — only catch what you can recover from.
- User-facing errors: human messages, never raw stack traces.
- Server errors: log structured (`console.error({ ctx, err })`), Sentry catches in prod.

## Security
- Never log: passwords, full API keys, full tokens.
- Never put secrets in client-side env vars (only `NEXT_PUBLIC_*` is exposed; double-check what goes there).
- Razorpay webhook: verify signature BEFORE reading body.
- Cron and admin endpoints: `isJob(req)` from `lib/auth/job-key.ts`, which checks `Authorization: Bearer ${CRON_SECRET}`.
- **`jsdom` stays on 25**, so `npm audit` keeps showing two high warnings (`jsdom`, `parse5`). Every version without them fails to load on Vercel, and the reader hides that: articles would just stop opening. The fault needs text that cannot arrive in a fetched page, and the reader catches it anyway. `scripts/check-launch.mts` tells you when a package would not load there; never run `npm audit fix --force`.

### Logging in
- **Who is asking is answered in one place**, `lib/auth/who.ts`. Supabase confirms the session on every request. Pages call `pageUser(path)` even though `proxy.ts` checks first; handlers call `requireUser`.
- The login shortcut for a developer's own computer is `devLogin` in `lib/auth/dev.ts`. It is off in every build. Never write another.
- Sign-up, reset, resend and changing an email give the same answer, after the same time, whether or not the address has an account. Keep it that way when adding a message.
- A change that could take an account away (password, email, two-step login, deleting it) goes through `proveOwner` in `lib/auth/prove.ts`.
- Passwords: at least 10 characters, no rules about symbols, and none found in a known leak (`lib/auth/password.ts`). Keep the minimum the same in Supabase.
- Limits are in `LIMITS` in `lib/auth/limits.ts`, by network and by account. Without Redis they are counted in memory. Nobody can be locked out for long by someone else: the strict count is for one account from one network, it clears in 15 minutes, and Google and a password reset still work.
- Where to go after a login passes through `safeNext`. Links in emails are built from `siteUrl()`, never from the request.
- Anything that changes data is refused when another site asks for it (`fromThisSite`, applied in `proxy.ts` and `requireUser`). A new endpoint that other servers call goes in `FOR_SERVERS` in `proxy.ts`, and needs its own proof.
- What a page may load is in `lib/csp.js`. Public pages share one policy (`next.config.js`); personal and login pages get a fresh one per visit (`lib/supabase/middleware.ts`), so an inline script there needs the visit's code. A new personal page goes in `PERSONAL` in that file and in the two lists in `next.config.js`.
- An address chosen by someone else is opened with `publicFetch` (`lib/net/public-fetch.ts`), never `fetch`.
- To try the login pages without the live project: `npx tsx scripts/fake-supabase.mts`, then start the app with the address and keys it prints. Emails land at `/outbox`.

## Disclaimers
- Every page showing stock data renders the footer disclaimer.
- Never use phrases: "buy", "sell", "should invest", "recommend", "guaranteed", "tip", "advice".
- Safe phrases: "watching", "trending", "tracked", "movement", "alert".

## Git
- Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`.
- Small commits, descriptive messages. No "wip" or "stuff".
