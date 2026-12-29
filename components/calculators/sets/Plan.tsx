"use client";

import type { ReactNode } from "react";
import { Engine } from "@/components/calculators/Engine";
import { PLAN } from "@/lib/calc/plan";

export default function Plan({ id, how }: { id: string; how: ReactNode }) { return <Engine calc={PLAN.find((c) => c.id === id)!} how={how} />; }
