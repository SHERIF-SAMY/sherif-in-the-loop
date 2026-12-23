"use client";

import { useState } from "react";

type Dot = { q: string; must: string; note?: string; name: string };
type Group = { id: string; title: string; note: string; score: string; dots: Dot[] };

/** Every real test case as a dot. Pressing one shows the question and what it checks. */
export function Tests({ groups, start, must, wrong }: { groups: Group[]; start: number; must: string; wrong: string }) {
  const [pick, setPick] = useState({ g: 0, i: start });
  const c = groups[pick.g].dots[pick.i];
  return (
    <>
      <div className="tests">
        {groups.map((g, gi) => (
          <div key={g.id}>
            <div className="race-head">
              <h4>{g.title}</h4>
              <p className="big" dir="ltr">{g.score}</p>
            </div>
            <p className="tests-note">{g.note}</p>
            <div className="dots">
              {g.dots.map((x, i) => (
                <button
                  key={x.name}
                  type="button"
                  aria-label={`${x.name}: ${x.q}`}
                  aria-pressed={pick.g === gi && pick.i === i}
                  data-ring={x.note ? "" : undefined}
                  onClick={() => setPick({ g: gi, i })}
                ><span /></button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="case" aria-live="polite">
        <div>
          <p className="case-label">{c.name}</p>
          <p className="case-q" dir="auto">{c.q}</p>
        </div>
        <div>
          <p className="case-label">{must}</p>
          <p className="case-text">{c.must}</p>
          {c.note && <><p className="case-label">{wrong}</p><p className="case-text">{c.note}</p></>}
        </div>
      </div>
    </>
  );
}
