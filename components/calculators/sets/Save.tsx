"use client";

import type { ReactNode } from "react";
import { Engine } from "@/components/calculators/Engine";
import { SAVE } from "@/lib/calc/save";

export default function Save({ id, how }: { id: string; how: ReactNode }) { return <Engine calc={SAVE.find((c) => c.id === id)!} how={how} />; }
