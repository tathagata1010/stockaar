# Feature Catalog

What exists, where it lives, and who can see it. Market pages are open to everyone. Personal pages need a login.

## Find stocks

| Page | What it does | Main code |
| --- | --- | --- |
| `/scans`, `/scans/[id]` | 65 ready-made lists, each with its rule, as a table or as charts. Price scans also show a track record and who is new this week. Seven follow rules that well-known investors wrote down (Graham, Buffett, Lynch, O'Neil and others), and say which parts of them we cannot check | `lib/scans.ts`, `lib/price-rules.ts`, `lib/track-record.ts` |
| `/watch` | Twelve companies a day, each told in under a minute by a hundred dots, silently or told by Siddhant, the voice of the videos (`docs/VOICE.md`). Every company has its own story: its price and results told by what happened to them, the two most unusual things about it, and its six answers, opening with the reason it is on the list. On a phone it fills the screen and runs on to the next one. `?s=TCS` starts with any company | `lib/twelve.ts`, `lib/story-pick.ts`, `lib/story.ts`, `lib/spoken.ts`, `components/film/` |
| `/wish` | A New Year wish to open and to send: fireworks that land as the new year, one dot for each of its market days, with the sender's name. The name stays after the `#` of the link, which no browser sends to a server. Open from 29 December to 31 January, otherwise it leads to the dashboard. The same moment, with a countdown to midnight in India and the old year day by day, is on the home page, the dashboard and `/2026` until 5 January | `lib/new-year.ts`, `components/newyear/` |
| `/today` | Today's cards: eight quick guesses a day on results, funds, the market and money sums, answered in dots. What someone answers, skips or asks for more of decides the next card. Beside them, everything the app has learnt, with a way to correct it, switch it off or clear it. Also on the home page. |
| `/you` | Made for you: what the companies you open have in common, others like them, five blind picks a day, your usual round and how each company did since you first looked. Worked out in the browser; nothing about the visitor is sent. |
| `/dots` | Connect the dots: what ties one company to another, as a web to walk through. A link is a shared business group, theme, line of work or named owner, each with its reason in words. A new pair to connect every day, a free walk from any company (`?s=`), and the shortest way between any two (`?s=&to=`). One small file (`/api/web`) holds the web; the walking happens in the browser | `lib/links.ts`, `lib/links-data.ts`, `components/dots/` |
| `/play` | One of the Nifty 100 a day to guess from its own figures: six clues, six tries, hints on sector, size and year after each guess. The answer is worked out from the date and checked on the server; what is played stays in the browser. `?d=` opens an earlier day | `lib/riddle.ts`, `lib/riddle-data.ts`, `components/play/` |
| `/warnings` | Shares on NSE's watch lists (ASM, GSM, ESM), in insolvency, behind on a loan, with many shares pledged or leaving futures, each explained, with a search over the whole list. The same notice stands at the head of a stock's page | `lib/exchange-watch.ts`, `components/stock/Warned.tsx` |
| `/scans/match` | Every scan one stock passes, and stocks ranked by matches | `lib/scans.ts` |
| `/screener` | 46 filters, themes, management outlook, typed search in English, Hindi or Hinglish, saved scans. Each result says how it differs from all stocks and offers three ways to narrow it, with the number each leaves | `lib/screen.ts`, `lib/ask-scan.ts`, `lib/screen-next.ts` |
| `/screener?rule=` | Write a rule by hand, or paste one from Screener.in | `lib/formula.ts` |
| `/themes`, `/themes/[id]` | 33 themes and 7 business groups, from defence to Tata, against the Nifty | `lib/themes.ts`, `lib/theme-data.ts` |
| `/map` | Every large company as a box, coloured by return or strength | `lib/treemap.ts` |
| `/hot-stocks`, `/anomalies`, `/trending` | Movers over a day, a month and a year; how restless today is against the past sixty sessions; stocks people are discussing | `lib/regroup.ts`, `lib/stir.ts`, `lib/market.ts`, `lib/reddit-buzz.ts` |
| `/stocks` | All 750 by size, business and share price, then A to Z | `lib/regroup.ts`, `lib/nse-symbols.ts` |
| `/compare/[pair]` | Two to eight companies side by side (`A-vs-B-vs-C`): price, growth, quality, safety and the business, with the strongest on each line marked and the differences in words | `lib/compare.ts`, `lib/compare-table.ts` |
| `/investors`, `/investors/[slug]` | Search any shareholder named in the filings, and see everything they hold, what it is worth and what changed in a quarter. Also which promoters bought or sold their own shares on the exchange | `lib/owners.ts`, `lib/investors.ts`, `lib/stake-changes.ts` |

## Mutual funds and planning

| Page | What it does | Main code |
| --- | --- | --- |
| `/funds` | Every open mutual fund as a dot, sorted four ways: what it holds, five-year return, against its index, yearly charge. Then by kind, by index and by fund house, with search and the funds someone follows | `lib/funds/`, `components/funds/FundSwarm.tsx` |
| `/funds/[id]` | One fund: what a monthly SIP or one amount really became, beside a Nifty 50 index fund and the middle fund of its kind; its rank; each calendar year; every one, three and five-year stretch; direct against regular in rupees; others like it | `lib/funds/view.ts`, `components/funds/Made.tsx` |
| `/funds/find` | All funds by return, charge, size, kind, house or index. The choices are in the address (`?track=nifty-50&sort=cost`) | `components/funds/Finder.tsx`, `/api/funds` |
| `/funds/compare?f=a,b` | Up to four funds side by side, the same SIP in each | `components/funds/Versus.tsx` |
| `/funds/category/[kind]`, `/funds/house/[slug]` | One kind of fund, or one house with the companies it owns most of | `lib/funds/kinds.ts` |
| `/calculators`, `/calculators/[id]` | 46 calculators in six groups (grow, save, borrow, tax, plan, shares). Each answers with a hundred dots, shows the years, explains itself, and can hold one answer while another is tried. What is typed stays in the address after `#`, which browsers never send | `lib/calc/`, `components/calculators/` |

## Understand the market

| Page | What it does | Main code |
| --- | --- | --- |
| `/` | A question box and today's most surprising answers in large words, with every company as a dot beside them: the ones that pass gather by sector. Someone who has been here before gets the market's day, their daily cards and most-used tool first | `lib/field.ts`, `lib/field-facts.ts`, `components/home/Telling.tsx`, `components/home/MarketField.tsx`, `components/desk/` |
| Every page with prices | Prices, moves, index levels, the map and the home dots update once a minute while the market is open, from one shared file | `lib/pulse.ts`, `lib/live.ts`, `components/anim/Live.tsx` |
| `/dashboard` | The market's day as a sky (sun, moon, countdown, the Nifty's line as the ground, kites for the biggest moves, a replay), indices, four scans, movers, and your desk: the tool you use most, what changed since you last looked, three ways to get more from it, and what goes well with it | `lib/market.ts`, `lib/sky.ts`, `components/home/SkyScene.tsx`, `components/desk/` |
| `/market` | Breadth over the past year: how many stocks are behind the index, and the year replayed with every company as a dot | `lib/technical-universe.ts`, `lib/market-year.ts` |
| `/week` | Five sessions in a few numbers. Source for the weekly post | `lib/week.ts` |
| `/sectors`, `/indices`, `/indices/[slug]` | Industry pages, and every NSE index with its own past, the stocks in it and the ETFs that track it | `lib/market.ts`, `lib/market-days.ts` |
| `/rotation` | Which sectors and themes are ahead of the market and which way each is heading, with what came next in the past. Also ₹10,000 in each sector since 2016, as a race | `lib/index-days.ts`, `lib/market-view.ts`, `lib/sector-race.ts` |
| `/flows` | What foreign and Indian funds bought and sold, and which way each side is betting on the index, day by day over a year. Says whether those bets have been a useful guide | `lib/futures.ts`, `lib/futures-view.ts`, `components/futures/TugOfWar.tsx` |
| `/futures` | Every stock with futures, placed by whether buyers or sellers are arriving or leaving, and where index options are piled up. Also a card on each stock's Price section. Always beside SEBI's count of traders who lost money | `lib/futures.ts`, `components/futures/` |
| `/world` | Thirteen markets on India's clock: who is open, how each last did, and where the Nifty stands over a year | `lib/world.ts`, `lib/world-hours.ts` |
| `/2026` | The calendar year in one minute, told by a hundred dots | `lib/year-film.ts`, `components/film/Reel.tsx` |
| `/valuation` | Each index's P/E against its own past | `lib/index-days.ts` |
| `/mood` | How fearful or greedy prices are, 0 to 100, with what came next | `lib/index-days.ts` |
| `/volume` | Stocks that traded far more than usual on any day of the past year, and how much of it was kept | `lib/stock-days.ts` |
| `/etfs` | Every ETF on NSE: how easy it is to sell and how closely it followed its index | `lib/etfs.ts` |
| `/results` | Latest quarter against a year ago, for every company, each a dot in the column its profit earned | `lib/fundamentals.ts`, `components/scans/ResultsSwarm.tsx` |
| `/announcements` | NSE filings sorted by kind, without routine notices | `lib/announcements.ts` |
| `/concalls` | Every latest earnings call in three lines, with tone, result grade, targets raised or cut, and search across what was said | `lib/concalls.ts`, `lib/guidance/concall.ts` |
| `/guidance` | Whose management is upbeat or careful, with exact quotes | `lib/outlook.ts`, `lib/guidance/transcripts.ts` |
| `/materials` | Oil, the dollar, metals, cotton, palm oil and sugar in rupees, with the companies that pay for each and those that earn from it | `lib/materials.ts` |
| `/ipos` | The last hundred listings over and under the price people paid, on day one and now; what is open, waiting to list or just listed, with who asked for it and where the money goes; a draw that shows the odds; every listing of the past year with what stands out about it. From NSE, main board and small companies | `lib/ipos.ts`, `lib/ipo-view.ts`, `lib/ipo-data.ts` |
| `/ipos/[name]` | One IPO, before and after it lists: what ₹100 or one lot became at the first trade, on day one and now, in dots; its place among the year's listings; who asked for it and the odds of getting any; what became of others wanted as much; dates, price and where the money goes. Main board and small companies, 222 of the past year and those to come | `lib/ipo-page.ts`, `components/ipos/`, `scripts/check-ipos.mts` |
| `/calendar`, `/news` | Result dates, headlines | `lib/news.ts` |

## One stock: `/stock/[symbol]`

Ten tabs, one shown at a time: Overview, Price, Management, Results, Checks, Value, Peers, Owners, News, About. On a phone a bar by the thumb goes back, on, or to any of them; every section ends with the next one. The ring round the logo opens the company's story: thirty seconds, five pictures.

Chart, strength and trend, what is going well and what is worth a closer look, quick checks, the latest earnings call (three lines, what happened, what they expect against the call before, growth drivers, admitted problems, questions they did not answer, each line opening to the exact words), the results in plain words (quarter, year, three years, cash, debt, by fixed rules), results by quarter and year, nine-question health score (Piotroski), full statements and ratios by year with a four-year trend on each line, the growth its price assumes, P/E at each year end against today, what management expects, press releases and presentations summarised in plain words with each point opening to the lines it came from, how it compares with a typical company in the same industry (NSE's classification, never an unrelated sector) and a table of those peers, announcements, news, AI summary (login), returns against the Nifty, scores, fundamentals, owners, dividends and splits, analysts, about, what changed since you last looked (kept in the browser), recently viewed stocks, and next steps that compare it with its closest rivals.

From the companies' own filings with NSE:

| Section | What it shows | Main code |
| --- | --- | --- |
| Where the money comes from | Each business the company reports: share of sales, growth and what it keeps per ₹100, with the story in words | `lib/segments.ts`, `lib/filed-results.ts` |
| Prices that affect it | The world prices behind its costs or income, and which way each is pushing | `lib/materials.ts` |
| Results | Quarters as filed, in place of Yahoo's, and up to nine years of sales and profit with growth over 3, 5 and 8 years | `lib/filed-results.ts`, `lib/statements.ts` |
| Things in the accounts to ask about | Ten accounting checks, each with the company's figures, the reason and the rule | `lib/red-flags.ts` |
| Largest outsiders and promoters | Everyone named in the last ownership filing, linked to what else they own | `lib/owners.ts` |
| Large holders buying and selling | Notices by promoters and holders of 5% or more, days after the trade, with how the shares changed hands | `lib/stake-changes.ts` |
| Annual reports | NSE's copies, ten years back | `lib/annual-reports.ts` |

## Tools

`/tools/basket` (equal money in up to ten companies against the Nifty 50, `lib/basket.ts`), `/tools/returns`, `/tools/priced-in` (reverse DCF), `/tools/sip-calculator`, `/tools/capital-gains-tax-calculator`, `/tools/doctor`, `/tools/stock-check`, `/tools/rsi`.

**What the app learns** (`lib/learner.ts`, `components/learner/store.ts`): each tool has a count of yes and no, split by before the open, market hours, after the close and weekend, fading by half in 21 days. Opening a page, staying, answering and "more like this" count for it; skipping, "fewer" and passing a next step by count against. It decides the cards at `/today` (`lib/deck.ts`), the first of the three next steps (`lib/steps.ts`), the order of the daily circles, which tool the desk opens on, the line under the greeting, the marked section on a company's page and the monthly amount funds and calculators start from. The fourth card is always something new.

**Made for you** (`/you`, `lib/taste.ts`, `lib/you.ts`, `lib/you-made.ts`, `components/you/`): each company opened, held, chosen or picked blind counts, more for coming back and staying, and fades by half in 45 days. `leansOf` compares 15 traits and the line of work with all 750 companies; a trait is used when at least half of theirs and three companies have it and it is clearly more common than usual, four at most. Every trait is a screener filter, so the button into the screener finds exactly that many. Turning a company down counts against its kind, and any trait can be switched off or added. **Pick blind** shows two companies by four figures only, each ahead on two, and says after five what the choices had in common. **Your round** is the order in which someone uses the tools they return to; the first card under "Where to go next" follows it. It also appears as a card on the home page, a line on stock pages ("Has 3 of the 4 things you look for") and a "Your kind" button on every list. The shared file is `/api/companies` (`lib/you-facts.ts`, about 87 KB before compression, the same for everyone).

**Your portfolio** (`/tools/portfolio`, `lib/holdings/`): add the trade or holdings file from any broker (Excel or CSV), or type the holdings in. It shows what they are worth, the yearly return, what the same money would have made in the Nifty 50, where the money sits, dividends received, what was sold and how it did since, and which holdings are on a warning list. Splits, bonuses, renamed companies and spun-off businesses are put right. The file is read in the browser and nothing about it is sent to us: the page fetches one file of prices for every company (`/api/book`), the same for everyone, and does the sums on the device. The stock page and the home page then show what you hold.

`/connect` explains the MCP server at `/api/mcp`, which lets Claude, ChatGPT and other assistants use the scans. It is read-only and returns our own ratings and lists, not a price feed.

## Sending things on
- **A picture for every page** (`/card`, `lib/cards.ts`, `lib/card-art.tsx`): a scan's finding, a company's year, a fund's real SIP, a calculator's answer, drawn in the site's dots from the latest figures. Link previews use the wide one. The square is for a chat and the tall one for a status or a story.
- **Share sheet** (`components/share`): on every open page, beside each finding on the first screen, and after a game. WhatsApp first, then the picture, the link, Telegram, X, and code for a website.
- **Pictures to post** (`/pictures`): six of today's, and one for any company, free for groups, channels and blogs.
- **Shared sums** (`/calculators/[id]/sum`): a calculator's link shows the answer before it is opened.
- **Morning email** (`lib/newsletter.ts`): one finding with its picture, a different one each weekday and in the subject line, a button to forward it on WhatsApp, and one more thing to try.
- **Which channel works** (`lib/came.ts`): visits, shares, sign-ups and payments counted by the place that brought them, in Vercel Analytics as `came`, `sent`, `subscribed`, `joined` and `paid`. The daily email list keeps the same place in `source`.

## On a phone

- **Explore** (`components/shell/Explore.tsx`). The fifth place in the bar. Eight cards (Market, Sectors, Find, Read, Check, Funds, Plan, Learn), each drawn in dots and naming what is in it. A card opens like a folder with its tools, each with a line on what it is for. Above them a box that finds a tool by the word somebody knows it by; the tools used most; and the company in hand, with all that can be done with it.
- **You** (`components/shell/YouPanel.tsx`). The face at the top: account, alerts, three text sizes, light or dark, and the way to install.
- **Install card** (`components/InstallCard.tsx`, rules in `lib/install.ts`). Offered on phones after 20 seconds on the first page of a visit, or 6 on a later one, once the reader has stopped scrolling. At most once a day, then after 2 days, 4 days and weekly. Never over a menu, a search or a half-typed word, and never on the login, account, reading, story or game pages. Android installs in one tap; an iPhone gets three pictured steps; inside Instagram, Facebook, LinkedIn or X it explains how to get to the real browser. Menu always has the same offer until it is installed.
- **Installed app** (`components/PhoneApp.tsx`, `app/manifest.ts`). Clear of the iPhone's own bars, a back button on the iPhone, a fresh page after ten minutes away, shortcuts from the icon on Android, and a page of our own when there is no internet (`public/sw.js`, which stores no pages or prices).
- **Alerts as notifications** (`components/alerts/PhoneAlerts.tsx`, `lib/push/`, `app/api/push/`). Beside the email, on every phone and computer somebody turns on, at no cost: it uses the free service each browser maker runs (Web Push). Offered on `/alerts`, and again the moment a first alert is saved. The browser's own question comes only after a tap on a button that shows what will arrive. One tap on a notification opens the company. On an iPhone it says that the site has to be on the home screen first and opens the pictured steps; inside Instagram, Facebook, LinkedIn or X it leads to the real browser. The same place lists the devices, with a way to turn off one or all. Logging out, changing the password or turning on two-step login ends them too. Hidden until the two keys are set.

## Login needed

`/watchlist` (15 stocks), `/alerts` (15), `/account`, `/read`, `/research`, AI summaries.

**Accounts** (`app/auth/`, `lib/auth/`): email and password, or Google. An email is confirmed before first use, a forgotten password is reset by a link that works on any device, and confirmation can be sent again. Under "Sign-in and security" on `/account` people can change their password or email, turn on two-step login with an authenticator app, and log out on every device. Changing any of these, or deleting the account, asks for the password again (for Google users, a fresh login).

## Plans

Everything is free while Pro is being prepared. Planned Pro (₹299 a month, ₹2,999 a year): unlimited watchlist and alerts, higher AI limits. Limits live in `PLANS` in `lib/constants.ts`.

## Not covered, because it needs paid data

Live concalls, what each mutual fund holds month by month (every house publishes its own file, so there is no fund overlap tool), full balance sheets older than four years (sales and profit go back to FY18 from the filings), intraday data without delay, and BSE-only companies.

Credit ratings: NSE's feed covers mostly unlisted borrowers, so it is not used.

## Required everywhere

Every page ends with the same piece (`components/NextSteps.tsx`): what to open next with its reading today, the company in hand, and the five steps Market, Find, Read, Weigh and Follow with this page marked. A stock page shows where else that company turns up (`components/stock/Everywhere.tsx`). Resting the mouse on any company's name opens a small card with its year and a few figures (`components/StockPeek.tsx`, `/api/stocks/[symbol]/peek`).

Every market page shows *"For informational purposes only. Not investment advice."* through `<PageFooter />` or `<Disclaimer />`.
