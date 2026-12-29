// A small, read-only MCP server, so people can use Bazaardots scans inside Claude,
// ChatGPT and other assistants. Stateless: every call is one POST and one JSON reply.
// It returns our own ratings, checks and lists, not a raw price feed.
import { NextResponse } from "next/server";
import { z } from "zod";
import { companyChecks } from "@/lib/checks";
import { checkAndIncrement, clientIp } from "@/lib/doctor/rate-limit";
import { ALL_SECTORS, searchSymbols } from "@/lib/nse-symbols";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS, findScan, type ScanRow } from "@/lib/scans";
import { getConcalls } from "@/lib/concalls";
import { MAX_RULE } from "@/lib/formula";
import { OUTLOOKS } from "@/lib/outlook-view";
import { CAPS, FILTERS, STAGES, cleanParams, describe, screen } from "@/lib/screen";
import { THEMES, themesOf } from "@/lib/themes";
import { siteUrl } from "@/lib/seo";
import { verdict } from "@/lib/track-record";
import { APP_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DAILY_LIMIT = 500;
const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const NOTE = `Informational only, not investment advice. ${APP_NAME} is not registered with SEBI. Prices can be delayed.`;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, mcp-protocol-version, mcp-session-id, authorization" };

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const readOnly = { readOnlyHint: true, openWorldHint: false };

const TOOLS = [
  { name: "list_scans", title: "List scans", description: "Ready-made scans of about 750 NSE stocks, each with its exact rule and how many stocks pass now.", inputSchema: obj({}), annotations: readOnly },
  { name: "run_scan", title: "Run a scan", description: "Stocks passing one scan now, with its rule and, for price scans, what happened after it over the past year.", inputSchema: obj({ scan: { type: "string", description: "Scan id from list_scans" }, limit: { type: "integer", minimum: 1, maximum: 50 } }, ["scan"]), annotations: readOnly },
  { name: "stock_summary", title: "Stock summary", description: "Plain checks, strength rating, trend and the scans one NSE stock passes.", inputSchema: obj({ stock: { type: "string", description: "NSE symbol or company name" } }, ["stock"]), annotations: readOnly },
  {
    name: "find_stocks", title: "Find stocks by filters",
    description: `Screen NSE stocks. Filters: ${FILTERS.map((f) => f.name).join(", ")}. Also sector, cap (${CAPS.map((c) => c.value).join(", ")}) stage (${STAGES.map((s) => s.value).join(", ")}), theme (${THEMES.map((t) => t.id).join(", ")}), outlook, which is what management expects (${OUTLOOKS.map((o) => o.value).join(", ")}), and rule, a formula up to ${MAX_RULE} characters such as "roce > 20 and pe < 25".`,
    inputSchema: obj({ filters: { type: "object", description: "Filter name to value, for example {\"roeMin\": 18, \"deMax\": 50, \"sector\": \"IT\"}", additionalProperties: { type: ["number", "string"] } }, limit: { type: "integer", minimum: 1, maximum: 50 } }, ["filters"]),
    annotations: readOnly,
  },
];

const brief = (r: ScanRow) => ({
  symbol: r.s, company: r.n, sector: r.sec, strength: r.st, strengthChangeInAMonth: r.sd, trend: r.stage,
  threeMonthReturnPct: round(r.r3m), oneYearReturnPct: round(r.r1y), pe: round(r.pe), roePct: round(r.roe), profitGrowthPct: round(r.ey), rocePct: r.rc, piotroski: r.fs, growthPricedInPct: r.ig, managementOutlook: r.ol, marketCapCr: r.mc === null ? null : Math.round(r.mc / 1e7),
  url: `${siteUrl()}/stock/${encodeURIComponent(r.s)}`,
});
const round = (n: number | null) => (n === null ? null : Number(n.toFixed(1)));

class ToolError extends Error {}

async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
  const data = await getScanData();
  if (!data) throw new ToolError("Market data is still loading. Try again in a few minutes.");
  const { snap, results, universe } = data;
  const asOf = asOfLabel(snap.asOf);
  const limit = z.number().int().min(1).max(50).catch(20).parse(args.limit);
  const byStrength = (rows: ScanRow[]) => rows.sort((a, b) => (b.st ?? 0) - (a.st ?? 0)).slice(0, limit).map(brief);

  if (name === "list_scans") {
    return { asOf, scans: SCANS.map((s) => ({ id: s.id, name: s.name, group: s.group, finds: s.finds, rule: s.rule, stocksPassing: results.counts[s.id] })), note: NOTE };
  }
  if (name === "run_scan") {
    const scan = findScan(String(args.scan ?? ""));
    if (!scan) throw new ToolError("No scan has that id. Call list_scans to see them.");
    const past = snap.record.scans[scan.id];
    return {
      asOf, name: scan.name, rule: scan.rule, checkNext: scan.check, stocksPassing: results.counts[scan.id],
      whatHappenedNext: past && snap.record.any ? `${verdict(past, snap.record.any)} One year of weekly samples; today's list of companies; costs ignored.` : "No track record for this scan.",
      stocks: byStrength(results.byScan[scan.id].map((s) => results.rows[s])), url: `${siteUrl()}/scans/${scan.id}`, note: NOTE,
    };
  }
  if (name === "stock_summary") {
    const entry = searchSymbols(String(args.stock ?? "").slice(0, 60), 1)[0];
    const row = entry && universe.find((r) => r.entry.symbol === entry.symbol);
    const calls = await getConcalls();
    if (!row) throw new ToolError("That company is not one of the stocks covered.");
    return {
      asOf, ...brief(results.rows[entry.symbol]), themes: themesOf(entry.symbol).map((t) => t.name),
      latestCall: calls[entry.symbol] ? { filed: calls[entry.symbol].at.slice(0, 10), transcript: calls[entry.symbol].url, inShort: calls[entry.symbol].headline.map((b) => b.text), expects: calls[entry.symbol].outlook.map((o) => ({ what: o.text, changeSincePreviousCall: o.change ?? null })), notAnswered: calls[entry.symbol].dodged.map((d) => d.text) } : null,
      managementSaid: row.outlook ? { filed: row.outlook.at.slice(0, 10), source: row.outlook.url, expectations: row.outlook.items.slice(0, 6) } : null,
      checks: companyChecks(row.fundamentals, entry.sector, snap.rows[entry.symbol] ?? null).map((c) => ({ question: c.label, answer: c.status === "ok" ? "looks fine" : c.status === "watch" ? "look closer" : "no data", detail: c.detail })),
      passes: results.bySymbol[entry.symbol].map((id) => findScan(id)!).map((s) => ({ name: s.name, rule: s.rule, caution: s.group === "Caution" })), note: NOTE,
    };
  }
  if (name === "find_stocks") {
    const params = cleanParams((args.filters ?? {}) as Record<string, unknown>, ALL_SECTORS);
    if (!Object.keys(params).length) throw new ToolError("None of those filters were recognised. See this tool's description for the names.");
    const rows = screen(universe, snap.rows, null, params);
    return { asOf, rules: Object.entries(params).flatMap(([k, v]) => describe(k, v) ?? []), stocksMatching: rows.length, stocks: byStrength(rows.map((r) => results.rows[r.entry.symbol])), url: `${siteUrl()}/screener?${new URLSearchParams(params)}`, note: NOTE };
  }
  throw new ToolError(`Unknown tool: ${name}`);
}

const message = z.object({ jsonrpc: z.literal("2.0"), id: z.union([z.string(), z.number()]).optional(), method: z.string(), params: z.record(z.string(), z.unknown()).optional() });
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: CORS });
const fail = (id: unknown, code: number, text: string, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message: text } }, status);

export async function POST(req: Request) {
  const parsed = message.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(null, -32600, "Send one JSON-RPC 2.0 message per request.", 400);
  const { id, method, params = {} } = parsed.data;
  // Notifications expect no reply.
  if (id === undefined) return new Response(null, { status: 202, headers: CORS });

  if (method === "initialize") {
    const wanted = String(params.protocolVersion ?? "");
    return json({ jsonrpc: "2.0", id, result: { protocolVersion: VERSIONS.includes(wanted) ? wanted : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "bazaardots", title: APP_NAME, version: "1.0.0" }, instructions: `Research data on about 750 NSE stocks. Show the rule behind any list you present. ${NOTE}` } });
  }
  if (method === "ping") return json({ jsonrpc: "2.0", id, result: {} });
  if (method === "tools/list") return json({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  if (method !== "tools/call") return fail(id, -32601, `Unknown method: ${method}`);

  const { ok } = await checkAndIncrement({ key: `mcp:${clientIp(req)}`, limit: DAILY_LIMIT }).catch(() => ({ ok: true }));
  if (!ok) return fail(id, -32000, "Daily limit reached. Try again tomorrow.");
  try {
    const result = await call(String(params.name ?? ""), (params.arguments ?? {}) as Record<string, unknown>);
    return json({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result } });
  } catch (e) {
    if (!(e instanceof ToolError)) console.error("[mcp]", e);
    return json({ jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: e instanceof ToolError ? e.message : "Something went wrong. Try again." }] } });
  }
}

export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
/** No server-sent stream is offered, which the protocol allows. */
export const GET = () => new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
