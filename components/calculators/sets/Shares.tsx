"use client";

import type { ReactNode } from "react";
import { Engine } from "@/components/calculators/Engine";
import { SHARES } from "@/lib/calc/shares";

export default function Shares({ id, how }: { id: string; how: ReactNode }) { return <Engine calc={SHARES.find((c) => c.id === id)!} how={how} />; }
