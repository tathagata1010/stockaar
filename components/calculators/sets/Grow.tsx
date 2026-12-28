"use client";

import type { ReactNode } from "react";
import { Engine } from "@/components/calculators/Engine";
import { GROW } from "@/lib/calc/grow";

export default function Grow({ id, how }: { id: string; how: ReactNode }) { return <Engine calc={GROW.find((c) => c.id === id)!} how={how} />; }
