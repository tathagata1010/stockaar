"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { Share2 } from "lucide-react";
import { plainPath } from "@/lib/came";

const Sheet = dynamic(() => import("./Sheet"), { ssr: false });

type Props = {
  /** The page to send, with whatever it needs to look the same. The one being read when left out. */
  of?: string;
  /** Said until the page's own finding has loaded. */
  title: string;
  /** Said in place of the finding: a result somebody is proud of. */
  text?: string;
  /** What is on the button. */
  children?: ReactNode;
  className?: string;
  label?: string;
};

/** The one way to send anything from this site. */
export function Send({ of, title, text, children, className = "btn-ghost", label }: Props) {
  const [path, setPath] = useState<string | null>(null);
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={label} onClick={() => setPath(of ?? plainPath(location.href))} className={className}>
        {children ?? <><Share2 aria-hidden className="h-4 w-4" /> Share</>}
      </button>
      {path && <Sheet path={path} title={title} text={text} onClose={() => setPath(null)} />}
    </>
  );
}
