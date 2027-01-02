"use client";

import { useState } from "react";
import { AlertForm } from "@/components/AlertForm";
import { PhoneAlerts } from "@/components/alerts/PhoneAlerts";

/** The form, and under it the offer of a notification, which speaks up once the first alert is saved. */
export function NewAlert({ disabled, symbol, first, push }: { disabled: boolean; /** The company they came from, already checked. */ symbol?: string; /** They have none yet. */ first: boolean; /** Notifications are set up on this site. */ push: boolean }) {
  const [saved, setSaved] = useState(false);
  return (
    <>
      <AlertForm key={symbol} disabled={disabled} defaultSymbol={symbol} onSaved={() => setSaved(first)} />
      {push && <PhoneAlerts saved={saved} />}
    </>
  );
}
