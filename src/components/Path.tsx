import { path, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";

export function Path({ d, lang }: { d: Dict; lang: Locale }) {
  return (
    <section id="path" className="section wrap" aria-labelledby="path-title">
      <h2 id="path-title" className="h2">{d.path.title}</h2>
      <ol className="timeline">
        {path.map((s) => (
          <li key={s.where.en + s.when.en}>
            <p className="when">{s.when[lang]}</p>
            <div>
              <h3 className="tl-what">{s.what[lang]}<span className="tl-where">{s.where[lang]}</span></h3>
              <p>{s.detail[lang]}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
