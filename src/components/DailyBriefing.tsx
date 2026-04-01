"use client";

import { useState } from "react";

const TRUNCATE_AT = 250;

export function DailyBriefing({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);

  if (text.length <= TRUNCATE_AT) {
    return (
      <p className="text-sm text-muted-foreground mt-0.5">{text}</p>
    );
  }

  return (
    <p className="text-sm text-muted-foreground mt-0.5">
      {expanded ? text : `${text.slice(0, TRUNCATE_AT)}...`}
      {" "}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="underline underline-offset-2 hover:text-foreground transition-colors"
      >
        {expanded ? "Show less" : "Read more"}
      </button>
    </p>
  );
}
