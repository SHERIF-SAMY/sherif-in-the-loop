import { scoutriq, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";

// Dumbbell rows: before and after on a 0-100% track.
export function BeforeAfter({ d, lang }: { d: Dict; lang: Locale }) {
  const f = d.work.featured;
  return (
    <figure className="ba">
      <figcaption className="ba-title">{f.chartTitle}</figcaption>
      <div className="ba-legend" aria-hidden="true">
        <span><i className="dot dot-before" />{f.before}</span>
        <span><i className="dot dot-after" />{f.after}</span>
      </div>
      <ul className="ba-rows">
        {scoutriq.metrics.map((m) => {
          const lo = Math.min(m.before, m.after) * 100;
          const hi = Math.max(m.before, m.after) * 100;
          return (
            <li key={m.label.en}>
              <p className="ba-label">{m.label[lang]}</p>
              <div className="ba-track" role="img" aria-label={`${m.label[lang]}: ${f.before} ${m.beforeText}, ${f.after} ${m.afterText}`}>
                <span className="ba-span" style={{ insetInlineStart: `${lo}%`, width: `${hi - lo}%` }} />
                <span className="dot dot-before" style={{ insetInlineStart: `${m.before * 100}%` }} />
                <span className="dot dot-after" style={{ insetInlineStart: `${m.after * 100}%` }} />
              </div>
              <p className="ba-vals" dir="ltr"><span>{m.beforeText}</span> → <b>{m.afterText}</b></p>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
