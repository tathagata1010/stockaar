# Getting Bazaardots known on a small budget

Do the checklist in [LAUNCH.md](LAUNCH.md) first. Promotion before that sends people to a slow site.

Most daily posting now runs on its own. Set it up once with [Automatic posts: one-time setup](#automatic-posts-one-time-setup), then only the hand-copied channels and replies need you.

## The one idea to repeat

**Stock research that shows its working.** Other sites give you a list. Bazaardots gives you the list, the exact rule behind it, and what usually happened next, even when the answer is "nothing special".

Every post should show one real, checkable thing from the site. That is cheaper than advertising, and harder to copy.

## Who to reach first

| Who | What they care about | Send them to |
| --- | --- | --- |
| People who bought their first shares in the past few years | "Is this company healthy?" in plain words | `/stock/ITC`, `/learn` |
| People who already use a screener | Rules, track records, CSV, saved scans | `/scans`, `/screener` |
| Hindi and Hinglish speakers | Typing what they want in their own words | `/screener` |
| People who use ChatGPT or Claude | Real numbers in place of guesses | `/connect` |

## Why start now

Three dates in the next eight weeks bring people looking for exactly what the site does:

| When | What happens | What to lead with |
| --- | --- | --- |
| About 10 January to 14 February 2027 | Companies report the October to December quarter | `/results`: who grew, who shrank. `/concalls`: who raised or cut their targets, with the exact words |
| 1 February 2027 | Union Budget, the usual date | Capital gains tax calculator. Update it the same day if rates change |
| Every weekend | People catch up on the week | `/week` |

## Thirty days

**Days 1 to 7: get ready.** Finish LAUNCH.md. Submit the sitemap in Search Console. Create accounts with the same name and picture on X, LinkedIn, Instagram and YouTube, plus a WhatsApp channel, and the four the engine posts to by itself: Telegram, Discord, Bluesky and Mastodon ([setup](#automatic-posts-one-time-setup)). Ask ten people to find one thing that confuses them, and fix what two or more mention.

**Days 8 to 14: small launch.** Post the four pictures in `docs/images/launch/`, one every second day. They carry the date of their prices, so remake them first with `npm run pictures -- <site address>`. Post in two communities where you already take part, after asking a moderator. Reply to every comment the same day.

**Days 15 to 21: results season.** Post one chart from `/results` each weekday: one sector, one sentence, no opinion on what to do. Write one guide that answers a question people asked you.

**Days 22 to 30: widen.** Post on Product Hunt and Show HN, with the connector as the angle. Submit the connector to the MCP directories. Email three college finance clubs with an offer to run a free session on how to read a scan.

### The weekly rhythm after that

| Day | Do this | Source |
| --- | --- | --- |
| Saturday | The week in four numbers, as a picture and a WhatsApp message | `/week` |
| Tuesday | "Does this work?": one scan and its track record | `/scans/...` |
| Thursday | One company against its sector, without a verdict | `/stock/...` |
| Monthly | One guide for a search that already brings impressions but few clicks | Search Console |

Saturday matters most. Keep it even if you drop everything else.

The engine now writes the Saturday post, a scan with its track record every weekday evening, and a company explained every weekday morning. What is left for you: copy them to LinkedIn, Instagram and the WhatsApp channel, reply to comments, and write the monthly guide.

## Where to put the money

These are spending caps, not price quotes. Move up only after the level before it has brought people who come back.

| Total for 30 days | Spend it on |
| --- | --- |
| Nothing beyond a domain | The plan above |
| Up to ₹10,000 | One or two small creators or finance newsletters, chosen for their comments and not their follower count. Pay for a demonstration of the tool. No stock picks |
| Up to ₹30,000 | The above, plus a search ad test, once Google has approved the account |

Do not buy followers, app-store style reviews, Telegram shout-outs or backlinks.

## Paid ads: sort out approval first

You cannot simply switch these on:

- **Google Ads** requires financial services advertisers in India to be verified, through G2 and then Google. It asks for the regulator's authorisation, or proof that you are exempt. [Google's rules](https://support.google.com/adspolicy/answer/12390640?hl=en), [who needs it](https://support.google.com/adspolicy/answer/12390454?hl=en)
- **Meta** (Facebook, Instagram) asks advertisers of securities and investments aimed at India for SEBI details. Unregistered advertisers must verify their identity or business. General financial education may be exempt. [Meta's announcement](https://developers.facebook.com/blog/post/2025/06/26/verification-and-transparency-requirements-for-advertisers-targeting-users-in-india-with-securities-and-investments-ads/)

Bazaardots is not registered with SEBI, so ask your lawyer which category applies before you pay for anything. Do not assume the calculators are exempt.

Once approved, test search ads only, at a small daily cap, on exact phrases:

| Ad group | Phrases | Page |
| --- | --- | --- |
| Screener | "nse stock screener free", "stock screener hindi" | `/screener` |
| Results | "quarterly results today nse" | `/results` |
| Tax | "ltcg calculator shares" | `/tools/capital-gains-tax-calculator` |

> **Headline:** Free NSE Stock Screener
> **Headline:** See the Rule Behind Every Scan
> **Text:** Type what you want in English or Hindi. 750 companies, no login. Information only, not investment advice.

Stop any phrase that uses up a week's cap without anyone opening a second page.

## Automatic posts: one-time setup

### What runs on its own

A GitHub Actions workflow (`.github/workflows/marketing.yml`, free for a public repository) writes posts from the site's own data and posts them. Times are India time and mean "from". The site starts it at the posting times: Vercel calls `/api/cron/start-posts` every quarter of an hour, and at the times in `lib/marketing/bell.ts` (7:45, 10:00, 13:00, 16:30, 17:00 and 19:30, each with a second look later) that asks GitHub to run the workflow with the slot `due`. GitHub's own timer stays as a spare: it starts runs late, often by an hour or two and now and then by six, and drops many. Either way the workflow asks `scripts/marketing/due.mjs` what is due and not done yet, and sends that once. No computer of yours has to be on.

| When | What | Links to |
| --- | --- | --- |
| Weekdays from 07:30, until 15:00 | Wrap of the last session, and one company explained ("in focus") | `/map`, `/stock/...` |
| Every day from 12:00 | One free feature of the site, with a voiced film of about 20 seconds showing it on the live site (YouTube Shorts, Instagram Reels, Telegram). Seventeen features take turns | the feature's page |
| Weekdays from 16:25, only if the market traded | The day's news as a voiced video: a company or the market, as soon as the closing prices are settled | `/stock/...`, `/map` |
| Weekdays from 16:45, only if the market traded | The busiest scans with their one-year record; new earnings calls (who raised or cut their own outlook, questions not answered); and the companies most discussed on Indian investing forums and in headlines that day, as counts only | `/scans`, `/concalls`, `/trending` |
| Every day from 19:00 | A second voiced video, on what is talked about most: gold, silver, crude oil, the dollar, another company, a new listing, how the last hundred IPOs did, and in the days around New Year what the year came to | `/etfs`, `/materials`, `/stock/...`, `/ipos`, `/2026` |
| Saturday from 09:30 | The week in numbers | `/week` |
| Sunday from 10:30 | What is new on the site, from the week's commits. Skipped in a quiet week | `/` |
| 1st of the month from 10:00 | Which scans beat a random stock over the past year, including the ones that did not | `/scans` |

How it behaves:

- **Exchange holidays need no list.** It reads the Nifty's own trading dates: each session is wrapped once, and nothing goes out on a day the market was shut. A morning run that starts after the open sends the wrap written the evening before, or nothing.
- **Every post carries** "For informational purposes only. Not investment advice." (threads open and close with it, and it is on every picture). A post that says buy, sell, a price target, "multibagger", "No. 1" or "real-time" is dropped, not published. A scan's record is never shown without the "any stock" figure beside it.
- **Models, sparingly:** one call a day writes two plain sentences about the company in focus, two to six write and check the news lines of the videos, and one a week rewrites commit messages for visitors. An answer with a figure that is not in the facts, or an advice word, is thrown away and the template is used. Pages never call a model for this.
- **Without Redis:** the day's posts and the engine's memory (what was posted, which companies were featured) travel between runs in a GitHub Actions cache, so it keeps working while Redis is down. With Redis back, they are also kept there.
- **Each link is tagged** `utm_source=<channel>&utm_campaign=<post>_<date>`, so Vercel Analytics shows which channel brings people.
- **Pictures:** one per post, 1200×630 for posts, 1080×1080 for the Instagram feed and 1080×1920 for stories, in the site's flat style.
- **Videos:** each one is a short product film: a spoken script, words that appear as they are said, sharp pictures of the live site on a phone with a camera that moves to what is being talked about, original music, and every cut on its beat. How it is made, in order:
  1. `takes.ts` opens the live site in Playwright's browser at phone size, types into the real search box or calculator, and photographs the page, the typing and the parts the film will zoom into. It never signs in anywhere. Figures that are spoken are read off the page at that moment.
  2. `offerings.ts` holds the script of each feature: one line per shot and what is on screen. `*Stars*` mark the words set on a coloured tile. Keep a film under 75 words.
  3. `voice.ts` has it spoken by Siddhant, one Indian man and the same in every video, chosen by ear. He is made by Maya 2 Native, a free model (Apache 2.0) that runs on GitHub's machine; no real person is copied. Every line is heard back by a speech recogniser and spoken again if a word is wrong or he stops in the middle of a phrase. If a word is still wrong after four tries, the video has no voice and is not posted: no other voice stands in for him. The last screen says the voice is computer-made. Then `timeline.ts` puts every word, tap and cut in time, and `sound.ts` writes the music and the sounds. Nothing is sampled or licensed.
  4. `stage.js` and `stage.css` draw it, and `film.ts` joins pictures and sound into the MP4.

  A video without its voice is never posted, and nothing at all is posted while the site does not answer. If a page changed and a part is missing, the film shows the whole page instead of the close-up and the run's summary says so. Make one feature's film with `npm run marketing -- --slot midday --topic hindi-search` (any id from `offerings.ts`), or in GitHub under Actions, Marketing, Run workflow. `MARKETING_BRAND` overrides the name used in posts and videos; without it they use the app's own name. Once Redis works, the site also serves the day's pictures at `/api/marketing/card?task=daily&date=<YYYY-MM-DD>&post=<wrap|stock|scans|calls>&format=<landscape|square>`.
- **The two news videos:** vertical, about 30 seconds each, on what people are talking about. The first (`short`) is the day on the market, the second (`talk`) is what is talked about most, listed company or not. They are never about the same thing on one day, and no company or theme comes back within a week.
  - `lib/marketing/buzz.ts` counts the day's headlines in the business papers the site already reads. A company counts when at least two papers wrote about it and its share moved 2% or more, or when four papers did, however little it moved. The market counts when the Nifty moved 0.8% or more, or when it was well up and ended down (or the other way round).
  - `lib/marketing/hot.ts` holds the themes. Each needs three papers and a price worth stopping for: far from its high or low of the year, or a changed year. Gold and silver are read from a fund that trades on NSE, because that is what people here paid, duty included. To add a theme, add a line to `THEMES`.
  - `lib/marketing/ipo.ts` makes the two clips on IPOs, from the IPO corner's own file and page (`lib/ipo-data.ts`, `/ipos`). A company's first day is told when two papers write about it: the IPO price, how the day went, and how many times over its shares were asked for. The last hundred listings are told in the evening, at most every 20 days, when three papers write about IPOs. Both need the sentence on `/ipos` that says how many rose on day one and how many are above water now: if it cannot be read, there is no clip. They never say whether to apply, and headlines on the unofficial "grey market" price are left out.
  - The year's video goes out on 31 December and the first days of January, only when the year broke a run of three or more, and only once our own page on the year shows the same figure.
  - The news line is summed up from those headlines. It is thrown away if it holds a figure, a name or a price move they do not, if it looks ahead, repeats a paper's own words or only restates the move. A second model then reads it against the headlines, and only a plain yes lets it through, so that "slips despite strikes" cannot become "slips because of strikes". Everything else is our own data. "Why" is asked only when a headline ties the reason to the move; without a reason, a theme's video says how many headlines it made. Each ends with a question and asks people to follow.
  - `--topic GOLD` (or a symbol, `MARKET`, `IPOS`, `YEAR2026`) makes a draft on that; a draft asked for this way is never taken for the day's real post.
  - What each is about is settled before anything big is installed, so a day without a topic costs a minute.
- **Learning from results:** every post that goes out is remembered with its opening and topic. From the next day the engine reads its likes, comments, shares and views where the network allows it (`lib/marketing/results.ts`), compares it with that network's usual post, and makes the better choices more often. Each run's summary shows the table. A new account has little to learn from: expect the first few weeks to be mostly trying things out. YouTube needs the wider permission in step 3 below, and Instagram's views, shares and saves need `instagram_manage_insights` on the token; without it only likes and comments are read.
- **Dry run until you say so.** Scheduled runs only write posts until the repository variable `MARKETING_POST` is `on`. Read them on the run's page (the summary lists every post for every channel) or download the `posts-...` artifact, which has the pictures.

### Titles, hashtags and search words

New accounts are found by search and by topic, not by followers, so every post says what people type:

- **Titles** start with the searched words: "Cupid share price falls 23% today", "Why did the stock market fall today?", "Gold price is down 31% from its January high". A video title then closes with the most usual search and the day ("| Cupid share news, 30 Dec"). "Why" is only used when the papers give a reason.
- **Company names** are the short ones people type (SBI, LIC, L&T, Zomato), listed in `TYPED_AS` in `lib/marketing/short.ts`.
- **Five hashtags per topic**, its own first (#CupidShare, never a bare #Cupid), then #ShareMarket and #StockMarketIndia. Instagram and YouTube get five, Facebook, LinkedIn and Mastodon three, X and Bluesky two.
- **Hidden search words** go to YouTube with each video (`words` on each story and feature).

The words come from YouTube's and Google's own suggestions for India and from the most-watched Shorts of the last ten days, read on 30 December 2026. Look again every couple of months. Never add a tag for something the post is not about: YouTube can take a video down for it.

### Step 1: create the accounts

Use the same name and picture everywhere, and stockaarin@gmail.com as the sign-up address.

| Channel | Free posting? | What to do |
| --- | --- | --- |
| Telegram channel | Yes | Create a public channel. In Telegram, message @BotFather, send `/newbot`, keep the token. Add the bot to the channel as an admin allowed to post. An account Telegram has limited for spam cannot create channels or bots: message @SpamBot to appeal, or use a separate number |
| Discord | Yes | In your server, open a channel's settings, Integrations, Webhooks, New Webhook. Copy its address |
| Bluesky | Yes | Create the account. Settings, Privacy and security, App passwords, add one. Never use the real password |
| Mastodon | Yes | Join an instance whose rules allow automated posting, and tick "This is an automated account" in the profile. Preferences, Development, New application with `write:statuses` and `write:media`. Copy the access token |
| X | Yes, through Buffer | See "X, LinkedIn and Facebook" below |
| YouTube (Shorts) | Yes, videos only | See "YouTube" below |
| Instagram (Reels and feed) | Yes | See "Instagram" below |
| LinkedIn page | Yes, through Buffer | See "X, LinkedIn and Facebook" below |
| Facebook Page | Yes, through Buffer: clips as Reels, the rest as picture posts | See "X, LinkedIn and Facebook" below |
| Reddit, WhatsApp channel | No | Copy from the run's summary. Post on Reddit only where the rules allow it, after asking a moderator; the write-up already says you built the site |

#### YouTube

1. Create the channel while signed in as stockaarin@gmail.com.
2. In Google Cloud Console, make a project, turn on "YouTube Data API v3", set up the OAuth consent screen (External; add stockaarin@gmail.com as a test user), then create an OAuth client of type "Desktop app". Keep its client ID and secret.
3. Get a refresh token once, for the scopes `https://www.googleapis.com/auth/youtube.upload` and `https://www.googleapis.com/auth/youtube.readonly` (the second reads how videos did), with the OAuth Playground (gear icon, "Use your own OAuth credentials") or any OAuth helper. While the consent screen is in "Testing", the token stops working after 7 days, so publish the consent screen ("In production"); for these scopes Google shows an "unverified app" warning to you only, which is fine.
4. Google may keep uploads from an unaudited project private. If the run's summary says a video went up as private, apply for the YouTube API audit (free) in the console, or make the videos public by hand until it is approved.

#### Instagram

1. Turn the account into a Professional account (Creator or Business) in its settings.
2. Meta for Developers needs a Facebook account (a real person's; a brand-new one cannot create a business for its first few hours). Create an app with the use case "Manage messaging & content on Instagram". New apps only get "API setup with Unified login", which needs a free business portfolio (create it from that page; skip verification). Then: App roles, Add People, Instagram Tester, the account; accept the invite in Instagram under Settings, Apps and websites, Tester Invites. Back on the setup page, step 1 "Create new configuration" (the template is fine), step 2 "Generate token" beside the account. This is a system-user token that never expires; the account's ID is shown beside it. Because it is a Facebook token, set `INSTAGRAM_GRAPH_HOST` to `graph.facebook.com`. While the app stays in development mode it can post only to accounts with a role on it, which is all we need.
   Check it without posting: `node node_modules/tsx/dist/cli.mjs scripts/marketing/instagram-check.mts` (reads the account and its daily publishing allowance; never prints the token).
3. Instagram fetches pictures and videos from a public address (pictures must be JPEG; the run makes a JPEG of the square card). Turn on GitHub Pages for this repository: Settings, Pages, deploy from the `gh-pages` branch (the first posting run that has `MARKETING_MEDIA_BASE_URL` set creates the branch, and GitHub usually turns Pages on by itself when that branch appears). Then set `MARKETING_MEDIA_BASE_URL` to `https://<user>.github.io/<repo>/media`. The branch keeps only the last two weeks, in one commit.

#### X, LinkedIn and Facebook, through Buffer

X charges for every post through its own API (US$0.015, or US$0.20 with a link), and LinkedIn lets an app post as a company page only after approving it, which it does for registered businesses. Facebook asks the same of apps that post to a Page. Buffer already has access to all three, and its free plan includes an API key.

1. Create the X account, and the Bazaardots page on LinkedIn (LinkedIn will not let a new profile create a page until it has some connections; anyone you trust with an established profile can create it and make you an admin). Create the Bazaardots Page on Facebook from your own account.
2. Create a free Buffer account and connect the X account, the LinkedIn **page** and the Facebook **Page** to it. The free plan takes three accounts. Posts never go to a personal LinkedIn profile or a Facebook group, even if one is connected.
3. In Buffer: Settings, API, create a key with the permissions `account:read`, `posts:read`, `posts:write`, `assets:read` and `assets:write`. Put it in `.env.local` as `BUFFER_API_KEY=`. A key works for everything in the Buffer account, so treat it like a password.
4. Check it without publishing: `node node_modules/tsx/dist/cli.mjs scripts/marketing/buffer-check.mts` lists the accounts and says where posts would go. Add `--draft` to save today's feature post as a draft in Buffer.

Limits of the free plan: 10 waiting posts per account (ours go out at once), and 1,000 requests per account every 30 days, of which we use two to four per post, for about 200 posts a month. Past a limit Buffer refuses the request and charges nothing; the run tries again later that day, the other channels carry on, and the summary says so. X gets one whole post with the picture, not a thread, because the free plan is not made for threads.

Without Buffer, each network's own API still works: X with its four keys and `X_POSTING=on` (paid), LinkedIn with `LINKEDIN_ACCESS_TOKEN` (scope `w_member_social`, 60 days) and `LINKEDIN_AUTHOR_URN` (`urn:li:person:<id>`, so posts come from your own profile).

### Step 2: put the keys in GitHub

Repository Settings, Secrets and variables, Actions. Secrets stay hidden; variables are shown in logs, so only names and switches go there. Vercel needs one, `MARKETING_START_KEY`, from the step below.

The quick way for the secrets, once they are in `.env.local` (run it yourself; it shows no values, and installs GitHub's command-line tool if needed):

```
powershell -ExecutionPolicy Bypass -File scripts\marketing\add-github-secrets.ps1
```

| Name | Secret or variable | Value |
| --- | --- | --- |
| `GROQ_API_KEY` | Secret | Same as `.env.local`. Writes the daily explainer |
| `NVIDIA_API_KEY` | Secret | Optional: the fallback model |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Secret | Optional, once the new Redis exists: lets runs reuse the site's market data and serve the pictures |
| `TELEGRAM_BOT_TOKEN` | Secret | From @BotFather |
| `TELEGRAM_CHANNEL_ID` | Variable | `@yourchannel` |
| `DISCORD_WEBHOOK_URL` | Secret | The webhook address |
| `BLUESKY_HANDLE` | Variable | `yourname.bsky.social` |
| `BLUESKY_APP_PASSWORD` | Secret | The app password |
| `MASTODON_INSTANCE` | Variable | For example `https://mastodon.social` |
| `MASTODON_ACCESS_TOKEN` | Secret | The application's token |
| `BUFFER_API_KEY` | Secret | From the Buffer steps. Covers X, LinkedIn and Facebook |
| `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET` | Secret | Only without Buffer, if you pay for X |
| `X_POSTING` | Variable | `on` only if you pay for X |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` | Secret | From the YouTube steps |
| `INSTAGRAM_ACCESS_TOKEN` | Secret | From the Instagram steps (unified login: never expires) |
| `INSTAGRAM_USER_ID` | Variable | The account's ID |
| `INSTAGRAM_GRAPH_HOST` | Variable | `graph.facebook.com` for a unified-login token; leave unset for an Instagram-login token |
| `MARKETING_MEDIA_BASE_URL` | Variable | `https://<user>.github.io/<repo>/media`, once GitHub Pages is on |
| `LINKEDIN_ACCESS_TOKEN` | Secret | Only without Buffer; renew every 60 days |
| `LINKEDIN_AUTHOR_URN` | Variable | Only without Buffer: `urn:li:person:<id>` |
| `NEXT_PUBLIC_SITE_URL` | Variable | The site's address. Defaults to `https://bazaardots.app` |
| `MARKETING_POST` | Variable | `on`, after step 3 |

A channel without its keys is skipped and named in the run's summary. The same names in `.env.local` let you test from your computer. A token that has expired shows up as a failed channel in the summary, and GitHub emails you.

### The key that lets the site start the posts

1. Signed in to GitHub as the repository's owner, open [a new fine-grained key, filled in](https://github.com/settings/personal-access-tokens/new?name=Bazaardots+posts&description=Lets+the+website+start+the+Marketing+workflow&expires_in=365&actions=write).
2. Under "Repository access" choose "Only select repositories" and pick this one. Under permissions only Actions (read and write) is needed; Metadata comes with it.
3. Generate it, and save it in Vercel: Project, Settings, Environment Variables, name `MARKETING_START_KEY`, Production only, marked Sensitive. It works from the next deployment on.

It can start and stop this repository's workflows and read their logs, but not change code or read secrets. It lasts a year; GitHub emails you before it ends. Without it the posts still go out, but late. Whether it works: Vercel, Project, Settings, Cron Jobs, `start-posts`, View Logs.

### Profile pictures and banners

`node node_modules/tsx/dist/cli.mjs scripts/marketing/banners.mts` draws them into `marketing/brand/`: `profile-picture.png` (for every network), `x-header.png`, `linkedin-cover.png` (profile), `linkedin-page-cover.png` (company page), `youtube-banner.png` and `facebook-cover.png`. The text sits inside each network's safe area, so nothing is cropped on phones. Upload them by hand when you create each account.

Bio to use everywhere (fits X's 160 characters): "Free research on NSE stocks: scans with their track records, earnings calls in three lines, search in English or Hindi. Information only, not advice." 

### Step 3: first run

1. Actions, Marketing, Run workflow: slot `morning`, Post off, Ignore the trading-day check on. Read the posts in the run's summary and look at the pictures in the artifact.
2. Try one real post from your computer: `npm run marketing -- --slot morning --force --post --channels telegram`. Check it in the channel.
3. Set the variable `MARKETING_POST` to `on`. From then on it runs by itself.

Running a slot again does not post twice. GitHub emails you when a run fails; one failed channel does not stop the others. GitHub turns off scheduled workflows in a public repository after 60 days without a commit, so push something at least every two months, or turn it back on under Actions.

On your computer:

```
npm run marketing -- --slot morning                   # dry run: marketing-out/<date>/morning.md and cards/
npm run marketing -- --slot evening --force --no-ai    # any day, without model calls
npm run marketing -- --slot weekly --post --channels telegram,bluesky
npm run marketing -- --slot midday --no-video          # today's feature post without the video
```

The videos need Playwright's browser once: `npx playwright install chromium`. Without ffmpeg on your computer you get a still of each shot instead of the video, and without the voice's files (`MARKETING_VOICE_DIR`) the timing is estimated; the GitHub workflow has both.

If the site says it is preparing its data for more than a few minutes, Redis has usually run out of its monthly request allowance (Upstash's free plan stops at 500,000). The site and the posts both need it back: wait for the monthly reset or move to a paid plan.

### Creators and newsletters: outreach that stays polite

Nothing is sent until you approve each row. Each person gets one email, ever: there are no follow-ups. At most five go out a day (`OUTREACH_DAILY_CAP`, never more than 20). Every email says it is not investment advice, has replies going to stockaarin@gmail.com, and ends with a line saying how to stop hearing from you. The working files stay on your computer, because the repository is public.

1. `npm run outreach -- init` copies `marketing/outreach/creators.seed.csv` to `creators.csv`. The starting list has nine well-known creators and newsletters and no contact details. Large creators rarely reply; add five to ten small ones whose comments you have read.
2. For each row you keep, find the business email the creator publishes for this purpose (a YouTube channel's About page, a newsletter's contact page). Put it in `contact`, and where you found it in `contact_source`; a row without a source is never sent. Do not use personal addresses, bought lists, scraped addresses or DMs.
3. Optional: in `liked`, write one specific thing of theirs you liked. The pitch's first line is written from it, and from nothing else.
4. `npm run outreach -- draft` writes `marketing/outreach/pitches/<id>.txt`. Read and edit each one, then set the row's `status` to `approved`.
5. `npm run outreach -- send --dry-run`, then `npm run outreach -- send`. It needs `RESEND_API_KEY` and `EMAIL_FROM` on a domain you have verified in Resend, which refuses Gmail senders. So outreach email waits for the domain in LAUNCH.md.
6. When someone says no: `npm run outreach -- stop their@address`. Mark replies by hand as `replied` or `declined`.


## Posts ready to adapt

Check the numbers on the page on the day you post, and use the date shown there.

**The track record (X, LinkedIn)**

> We tested our own stock scans on the past year.
>
> Any NSE stock we cover beat the Nifty over the next month 49% of the time. Stocks with a sudden jump in volume? 46%.
>
> So a volume surge told you nothing useful. We show this on every price scan, including the ones that did not work.
>
> One year of data, today's list of companies, costs ignored. Not investment advice. <link>

**Typed search (Instagram, WhatsApp, YouTube Short)**

> Type "कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है" and get the list, with the exact filters it used.
>
> Free, no login. जानकारी के लिए, निवेश की सलाह नहीं। <link>

**The week (WhatsApp channel, every Saturday)**

> This week: Nifty <move>. <x>% of stocks went up.
> Best sector: <name>. Weakest: <name>.
> The rest, in one page: <link>/week
> Information only, not investment advice.

**Earnings season (X, LinkedIn, every evening in January)**

> <n> companies raised a target on today's calls, <n> cut one.
> Biggest cut: <company>, "<exact words>".
> Every call in three lines, and the sentence behind each line, free: <link>/concalls?change=cut
> Information only, not investment advice.

**For developers (Show HN)**

> Show HN: An MCP server for Indian stock scans that reports when a scan does not work
>
> It exposes 65 rule-based scans over about 750 NSE stocks. Each price scan is replayed over the past year, so the assistant can say whether it beat a random stock. Read-only, no key. I would like feedback on the method. <link>

**To a small creator**

> Hi, I built a free tool that shows the rule behind each stock scan and whether it worked. I would like to pay you to try it on camera and say what you think, good or bad. No stock recommendations, and the video must be marked as paid. Interested?

## Lines you must not cross

- No "best stocks", "multibagger", "sure-shot" or price targets.
- Never use the 56% figures alone to sell the site. Always show the 49% beside them, and say it covers one year.
- Do not write "India's best" or "No. 1" unless an independent source says so.
- Label every paid post as an ad.
- Post as yourself. No fake accounts, invented reviews or made-up user counts.

## How to tell if it is working

Look once a week, not every day.

| Number | Where | If it is weak |
| --- | --- | --- |
| Search impressions, then clicks | Search Console | Impressions but few clicks: rewrite that page's title |
| Pages per visit | Vercel Analytics | Fix the first page people land on before sending more people |
| Newsletter subscribers | Supabase | Move the sign-up next to the thing people came for |
| New accounts | Supabase | Ask five users what they expected to be able to do |
| What people ask for | Your inbox and comments | Build the thing three people asked for |

Judge each channel after four weeks. Double the one that brings people back, and stop the weakest.

No plan can promise fame or a first place on Google. This one is meant to show you cheaply what works, so that you only spend on that.
