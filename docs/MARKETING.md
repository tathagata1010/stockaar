# Getting Stockaar known on a small budget

Do the checklist in [LAUNCH.md](LAUNCH.md) first. Promotion before that sends people to a slow site.

## The one idea to repeat

**Stock research that shows its working.** Other sites give you a list. Stockaar gives you the list, the exact rule behind it, and what usually happened next, even when the answer is "nothing special".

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

**Days 1 to 7: get ready.** Finish LAUNCH.md. Submit the sitemap in Search Console. Create accounts with the same name and picture on X, LinkedIn, Instagram and YouTube, plus a WhatsApp channel. Ask ten people to find one thing that confuses them, and fix what two or more mention.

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

Stockaar is not registered with SEBI, so ask your lawyer which category applies before you pay for anything. Do not assume the calculators are exempt.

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
> It exposes 33 rule-based scans over about 750 NSE stocks. Each price scan is replayed over the past year, so the assistant can say whether it beat a random stock. Read-only, no key. I would like feedback on the method. <link>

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
