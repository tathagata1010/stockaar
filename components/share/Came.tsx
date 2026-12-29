"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "@/components/useSession";
import { arrive, joined, trying } from "./count";

let been = false;

/** Notes which channel brought a visit, and whether it brought somebody who joined (lib/came.ts). Shows nothing. */
export function Came() {
  const path = usePathname(), { email } = useSession();
  useEffect(() => { if (!been) { been = true; arrive(); } }, []);
  useEffect(() => { if (path === "/auth/signup") trying(); }, [path]);
  useEffect(() => { if (email) joined(); }, [email]);
  return null;
}
