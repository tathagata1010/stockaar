"use client";

import { useState } from "react";
import { AlertForm } from "@/components/AlertForm";
import { PhoneAlerts } from "@/components/alerts/PhoneAlerts";

/** The form, and under it the offer of a notification, which speaks up once the first alert is saved. */
export function NewAlert({ disabled, first, push }: { disabled: boolean; /** They have none yet. */ first: boolean; /** Notifications are set up on this site. */ push: boolean }) {
  const [saved, setSaved] = useState(false);
  return (
    <>
      <AlertForm disabled={disabled} onSaved={() => setSaved(first)} />
      {push && <PhoneAlerts saved={saved} />}
    </>
  );
}
