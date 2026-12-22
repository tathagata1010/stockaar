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
- `lib/supabase/server.ts` for server components / route handlers.
- `lib/supabase/client.ts` for client components.
- **Never** use service role key in user-facing routes. Only in: `/api/cron/*`, `/api/razorpay/webhook`, admin scripts.
- Trust RLS — don't add redundant `where user_id = ...` clauses; let RLS enforce.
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
- Auth check at top of handler — return 401 if no session.
- Plan gating: read `profile.plan`, compare against `PLANS[plan].maxX`.

## Stock Data
- Always call `getQuote()` / `getQuotes()` from `lib/upstox.ts` (filename kept for import stability — wraps Yahoo Finance v7 bulk + v8 chart fallback).
- Quote cache TTL = 60s. Don't change without reason.
- On upstream failure → log, return null, UI shows "data unavailable".
- Symbols are uppercase (`RELIANCE`, not `reliance`).

## One place for each rule
- A scan: `lib/scans.ts`. If it uses only prices, put its test in `lib/price-rules.ts` and it gets a track record by itself.
- A screener filter: `lib/screen.ts`. The page, the typed search, the connector and the saved scans all read it.
- Which company a headline is about: `lib/mentions.ts`.
- A theme or business group: one entry in `lib/themes.ts`. The page, filter, typed search, connector and sitemap follow.
- A figure people can use in their own rule: one entry in `FIELDS` in `lib/formula.ts`.
- What management said: never store words a model wrote. `lib/guidance/transcripts.ts` lets it pick sentence numbers only, and copies the quote from the filing.
- After each results season, run `npm run concalls` to summarise every company's newest call. It can be stopped and restarted, and keeps a line only when its figures appear in the sentences it cites. The hourly guidance job summarises calls filed after that.
- Public pages must be the same for every visitor: never read cookies or the session on the server in a public page or a layout above one. The CDN caches them (`next.config.js`); per-person parts read the session in the browser (`components/useSession.ts`). Personal pages are listed in `PUBLIC_PAGES`' exclusions.
- Peers come from `lib/peer-group.ts`: NSE's basic industry, then its broad industry, never a whole sector when NSE's classification covers the company. When no group is big enough, say there is no fair comparison. Refresh `lib/industries.json` with `npm run industries` when companies are added.
- Press releases and presentations: `npm run documents` summarises each company's newest ones into `lib/doc-notes-seed.json`; the hourly guidance job adds new filings. A point is kept only when its figures appear in the lines it cites.
- Results in plain words (`lib/results-in-words.ts`) are fixed rules over the reported figures. Do not hand them to a model.
- Dividend yield is what was paid in the past twelve months over the price (`paidYield` in `lib/fundamentals.ts`). Yahoo's own yield fields are wrong for some companies.
- After changing a data source, run `npm run check:data`. It compares market cap, P/E, ROE and dividend yield with screener.in for 30 companies.
- The tab icon is drawn from the क of the wordmark. Edit `app/icon.svg` or the two SVGs in `public/`, then run `npm run icons`.
- After changing the typed search, run `npm run check:ask`. It asks every model the same ten questions.
- Big data sets built by a job: `lib/snapshot-store.ts`. Change the key's version when the shape changes.
- A new page: add it to `components/nav-items.ts` and `app/sitemap.ts`.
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
- The design rules sit at the top of `app/globals.css`: flat, plain, no gradients, glow or entrance animation.
- Green and red mean price direction only. The marigold `--mark` colour is only for the logo, the current page and "this one" on a chart.
- A list of stocks is always a table. Use `ScanTable`, with `toolbar={false}` for short lists.
- Use `cn()` from `lib/utils.ts` to merge classes.
- Color palette in `tailwind.config.ts`: `bg`, `fg`, `muted`, `accent` (green), `danger` (red), `card`, `border`.

## Naming
- Components: `PascalCase.tsx`
- Utilities/lib: `camelCase.ts`
- Routes: `kebab-case/` directories
- Constants: `UPPER_SNAKE_CASE`
- Database tables: `snake_case` plural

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
- Cron endpoints: check `Authorization: Bearer ${CRON_SECRET}`.

## Disclaimers
- Every page showing stock data renders the footer disclaimer.
- Never use phrases: "buy", "sell", "should invest", "recommend", "guaranteed", "tip", "advice".
- Safe phrases: "watching", "trending", "tracked", "movement", "alert".

## Git
- Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`.
- Small commits, descriptive messages. No "wip" or "stuff".
