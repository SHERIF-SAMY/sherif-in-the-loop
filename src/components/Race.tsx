"use client";

import { useEffect, useRef, useState } from "react";
import { race } from "@/content/site";

type Text = Record<
  "raceTitle" | "raceText" | "slow" | "fast" | "unit" | "statusStart" | "statusRunning" | "statusDone" | "statusNote" | "run" | "running" | "code" | "repo",
  string
>;

const people = Array.from({ length: race.users }, (_, k) => k);

/** Replays the load test in real time: one lane answers one by one, the other all together. */
export function Race({ t }: { t: Text }) {
  const [clock, setClock] = useState<number | null>(null); // seconds since start; null before the first run
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const running = clock !== null && clock < race.slow;

  useEffect(() => () => clearInterval(timer.current), []);

  const run = () => {
    if (running) return;
    clearInterval(timer.current);
    const t0 = performance.now();
    setClock(0);
    timer.current = setInterval(() => {
      const s = Math.min(race.slow, (performance.now() - t0) / 1000);
      setClock(s);
      if (s >= race.slow) clearInterval(timer.current);
    }, 60);
  };

  // Before the first run the lanes show the moment the async one has finished.
  const at = clock ?? race.fast;
  const lanes = [
    { name: t.slow, total: race.slow, done: (k: number) => (race.slow * (k + 1)) / race.users },
    { name: t.fast, total: race.fast, done: (k: number) => race.fast * (0.72 + k * 0.028) },
  ];

  return (
    <div className="race">
      <h3>{t.raceTitle}</h3>
      <p>{t.raceText}</p>
      {lanes.map((l) => (
        <div key={l.name} className="race-lane">
          <div className="race-head">
            <h4>{l.name}</h4>
            <p className="big">{(clock === null ? l.total : Math.min(l.total, at)).toFixed(1)}{t.unit === "s" ? "" : " "}{t.unit}</p>
          </div>
          <div className="race-people" aria-hidden="true">
            {people.map((k) => <span key={k} data-done={at >= l.done(k) - 0.001 || undefined} />)}
          </div>
        </div>
      ))}
      <p className="race-note"><span role="status">{clock === null ? t.statusStart : running ? t.statusRunning : t.statusDone}</span> {t.statusNote}</p>
      <div className="actions">
        <button type="button" className="btn btn-ink" onClick={run}>{running ? t.running : t.run}</button>
        <a href={t.repo} className="link">{t.code}</a>
      </div>
    </div>
  );
}
