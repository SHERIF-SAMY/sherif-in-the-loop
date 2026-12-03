import type { Dict } from "@/content/ui";

const rows = [
  { key: "sync", seconds: 18.3 },
  { key: "async", seconds: 2.8 },
] as const;

export function RenthubChart({ d }: { d: Dict }) {
  const c = d.work.renthubChart;
  const max = 18.3;
  return (
    <figure className="bars">
      <figcaption className="ba-title">{c.title}</figcaption>
      <ul>
        {rows.map((r) => (
          <li key={r.key} className={`bar-row bar-${r.key}`}>
            <span className="bar-name">{c[r.key]}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${(r.seconds / max) * 100}%` }} />
            </span>
            <span className="bar-val" dir="ltr">{r.seconds}s</span>
          </li>
        ))}
      </ul>
      <p className="bars-note">{c.note}</p>
    </figure>
  );
}
