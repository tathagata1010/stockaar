import { NextResponse } from "next/server";
import { z } from "zod";

/** The database's own words go to our log. Readers get a plain sentence, and nobody learns how the tables are built. */
export function failed(where: string, error: { code?: string; message?: string }): NextResponse {
  console.error(`[${where}]`, error.code ?? "", error.message ?? "");
  return NextResponse.json({ error: "Something went wrong on our side. Try again in a minute." }, { status: 500 });
}

export const isId = (id: string) => z.string().uuid().safeParse(id).success;

/** The same answer for something that never existed and something that belongs to someone else. */
export const NOT_FOUND = () => NextResponse.json({ error: "Not found" }, { status: 404 });
