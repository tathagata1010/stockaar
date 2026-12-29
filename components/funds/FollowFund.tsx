"use client";

import { Star } from "lucide-react";
import { follow, useFollowed } from "@/components/funds/store";
import { cn } from "@/lib/utils";

export function FollowFund({ id }: { id: string }) {
  const ids = useFollowed(), on = !!ids?.includes(id);
  return <button type="button" aria-pressed={on} onClick={() => follow(id, !on)} className="btn-ghost"><Star className={cn("h-4 w-4", on && "fill-mark text-mark")} /> {on ? "Following" : "Follow"}</button>;
}
