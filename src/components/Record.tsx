import Image from "next/image";
import { awards, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";

export function Record({ d, lang }: { d: Dict; lang: Locale }) {
  return (
    <section id="record" className="section wrap" aria-labelledby="record-title">
      <h2 id="record-title" className="h2">{d.record.title}</h2>
      <p className="lead">{d.record.lead}</p>
      <ol className="awards">
        {awards.map((a) => (
          <li key={a.event} className={a.image ? "has-photo" : undefined}>
            <div className="award-media">
              {a.image ? (
                <Image src={a.image.src} alt={a.image.alt[lang]} fill sizes="(max-width: 640px) 90vw, 760px" />
              ) : (
                <span className="award-tile" aria-hidden="true">
                  <span className="award-place">{a.place[lang]}</span>
                  <span className="award-ph">{d.record.noPhoto}</span>
                </span>
              )}
            </div>
            <div className="award-body">
              <p className="award-meta"><span className="num">{a.year}</span>{a.field && <span>{a.field[lang]}</span>}</p>
              <h3 className="award-event" dir="ltr">{a.event}</h3>
              <p className="award-result">
                <span className={`place place-${a.place.en.toLowerCase()}`}>{a.place[lang]}</span>
                {a.note && <span className="place-note">{a.note[lang]}</span>}
                <span className="award-project" dir="ltr">{a.project}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
