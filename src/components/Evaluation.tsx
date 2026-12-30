import type { CaseView } from "@/content/cases";
import type { Dict } from "@/content/ui";

/** For each real test, whether it failed in the first full run. */
export type FirstRun = { golden: boolean[]; red: boolean[] };

/** How a project was measured: the method, before and now, and the other numbers. */
export function Evaluation({ c, t, firstRun }: { c: CaseView; t: Dict["projects"]; firstRun?: FirstRun }) {
  return (
    <section className="ev" data-case={c.id}>
      <div className="ev-head">
        <h3>{t.measured}</h3>
        <p>{c.how}</p>
      </div>
      <div className="ev-grid">
        <ul className="bars">
          {c.bars.map((b) => (
            <li key={b.label}>
              <p>{b.label}</p>
              {b.before && (
                <div className="bar-row">
                  <span>{t.before}</span>
                  <i aria-hidden="true"><u style={{ width: `${b.before.share}%` }} /></i>
                  <b dir="ltr">{b.before.text}</b>
                </div>
              )}
              <div className="bar-row" data-now="" data-alone={b.before ? undefined : ""}>
                {b.before && <span>{t.now}</span>}
                <i aria-hidden="true"><u style={{ width: `${Math.max(b.now.share, 1)}%` }} /></i>
                <b dir="ltr">{b.now.text}</b>
              </div>
            </li>
          ))}
          {firstRun && (
            <li>
              {(["golden", "red"] as const).map((k) => (
                <div key={k} className="first-run" data-group={k} aria-hidden="true">
                  {firstRun[k].map((failed, i) => <i key={i} data-ring={failed || undefined} />)}
                </div>
              ))}
              <p className="ev-small">{t.dots}</p>
            </li>
          )}
        </ul>
        <ul className="ev-numbers">
          {c.numbers.map((n) => <li key={n.label}><b dir="ltr">{n.value}</b><span>{n.label}</span></li>)}
        </ul>
      </div>
      {c.note && <p className="ev-note">{c.note}</p>}
    </section>
  );
}
