"use client";

import type { ReactNode } from "react";
import { Engine } from "@/components/calculators/Engine";
import { TAXES } from "@/lib/calc/tax";

export default function Taxes({ id, how }: { id: string; how: ReactNode }) { return <Engine calc={TAXES.find((c) => c.id === id)!} how={how} />; }
