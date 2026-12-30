"use client";

import { useState } from "react";
import type { Dict } from "@/content/ui";

/** One question from Saari's evaluation set, asked on two dates. The answers are its own. */
export function SaariDates({ t }: { t: Dict["saari"]["dates"] }) {
  const [on, setOn] = useState(0);
  const now = t.answers[on];
  return (
    <div className="dates">
      <h3>{t.title}</h3>
      <p>{t.text}</p>
      <p className="dates-q">{t.question}</p>
      <div className="dates-pick" role="group" aria-label={t.pick}>
        {t.answers.map((a, i) => (
          <button key={a.date} type="button" aria-pressed={i === on} onClick={() => setOn(i)}>{a.date}</button>
        ))}
      </div>
      <div className="dates-a" role="status" data-open={now.open || undefined}>
        <p className="dates-state">{now.state}</p>
        <p>{now.text}</p>
        <ul aria-label={t.sources}>{now.cites.map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
      <p className="dates-note">{t.note}</p>
    </div>
  );
}
