// Small pieces shared by the project sections.

export function Facts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="facts">
      {items.map((x) => (
        <div key={x.label}>
          <dt>{x.label}</dt>
          <dd>{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Numbers({ items }: { items: { value: string; label: string }[] }) {
  return (
    <ul className="numbers">
      {items.map((x) => (
        <li key={x.label}>
          <p className="big" dir="auto">{x.value}</p>
          <p>{x.label}</p>
        </li>
      ))}
    </ul>
  );
}

export type ChainStep = { title: string; text: string; mine?: boolean };

/** Steps drawn as the joined teeth of the letter sheen. A dot marks Sherif's own work. */
export function Chain({ steps, label, mineLabel }: { steps: ChainStep[]; label: string; mineLabel?: string }) {
  return (
    <ol className="chain" aria-label={label}>
      {steps.map((s) => (
        <li key={s.title} data-mine={s.mine || undefined}>
          <span className="dot" aria-hidden="true" />
          <span className="tooth" aria-hidden="true" />
          <h3>{s.title}{s.mine && mineLabel && <span className="sr-only"> ({mineLabel})</span>}</h3>
          <p>{s.text}</p>
        </li>
      ))}
    </ol>
  );
}
