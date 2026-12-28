import { BORROW } from "./borrow";
import { GROW } from "./grow";
import { PLAN } from "./plan";
import { SAVE } from "./save";
import { SHARES } from "./shares";
import { TAXES } from "./tax";
import type { Calc, GroupId } from "./types";

export const CALC_GROUPS: { id: GroupId; name: string; does: string; tint: string }[] = [
  { id: "grow", name: "Grow", does: "SIPs, goals and returns", tint: "--t-sea" },
  { id: "save", name: "Save", does: "Deposits, PPF, PF and pensions", tint: "--t-sky" },
  { id: "borrow", name: "Borrow", does: "EMIs, paying early, rent or buy", tint: "--t-clay" },
  { id: "tax", name: "Tax and pay", does: "Income tax, HRA, take-home, GST", tint: "--t-plum" },
  { id: "plan", name: "Plan", does: "Retirement, cover and a safety net", tint: "--t-sun" },
  { id: "shares", name: "Shares", does: "Charges, averages and risk", tint: "--t-sky" },
];
export const CALCS: Calc[] = [...GROW, ...SAVE, ...BORROW, ...TAXES, ...PLAN, ...SHARES];
export const calcOf = (id: string) => CALCS.find((c) => c.id === id) ?? null;
export const hrefOf = (c: Pick<Calc, "id" | "href">) => c.href ?? `/calculators/${c.id}`;
