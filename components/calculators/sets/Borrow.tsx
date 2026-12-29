"use client";

import type { ReactNode } from "react";
import { Engine } from "@/components/calculators/Engine";
import { BORROW } from "@/lib/calc/borrow";

export default function Borrow({ id, how }: { id: string; how: ReactNode }) { return <Engine calc={BORROW.find((c) => c.id === id)!} how={how} />; }
