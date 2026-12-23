import Image from "next/image";
import { awards, links, path, projects, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";

type Props = { d: Dict; lang: Locale };

export function More({ d, lang }: Props) {
  return (
    <section id="more" data-sec="more" className="mist">
      <div className="in block">
        <h2 className="subtitle">{d.more.title}</h2>
        <ul className="more">
          {projects.map((p) => (
            <li key={p.slug}>
              <h3><a href={p.repo}>{p.title[lang]}</a></h3>
              <p>{p.text[lang]}</p>
              <p className="muted" dir="ltr">{p.stack.join(", ")}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Wins({ d, lang }: Props) {
  const comma = lang === "ar" ? "، " : ", ";
  return (
    <section id="wins" data-sec="wins" className="ink">
      <div className="in block">
        <h2 className="subtitle">{d.wins.title}</h2>
        <ul className="wins">
          {awards.map((a, i) => (
            <li key={a.event} data-size={i < 2 ? "big" : "small"}>
              <div className="win-photo">
                <Image src={a.image.src} alt={a.image.alt[lang]} fill sizes={i < 2 ? "(max-width: 760px) 100vw, 560px" : "(max-width: 760px) 100vw, 280px"} style={{ objectPosition: a.image.focus }} />
              </div>
              <p className="win-place">{(a.headline ?? a.place)[lang]}</p>
              <p className="win-event"><bdi>{a.event}</bdi></p>
              <p className="win-more">{[a.project, a.year, a.field?.[lang] ?? (a.headline && a.place[lang])].filter(Boolean).join(comma)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Path({ d, lang }: Props) {
  return (
    <section id="path" data-sec="path" className="white">
      <div className="in block">
        <h2 className="subtitle">{d.path.title}</h2>
        <ol className="path">
          {path.map((s) => (
            <li key={s.when.en}>
              <p className="muted">{s.when[lang]}</p>
              <h3>{s.what[lang]}</h3>
              <p>{s.where[lang]}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Contact({ d }: { d: Dict }) {
  return (
    <section id="contact" data-sec="contact" className="cobalt">
      <div className="in contact">
        <h2 className="title">{d.contact.title}</h2>
        <p className="lead">{d.contact.lead}</p>
        <a href={`mailto:${links.email}`} className="mail" dir="ltr">{links.email}</a>
        <div className="contact-links">
          <a href={links.linkedin}>LinkedIn</a>
          <a href={links.github}>GitHub</a>
          <a href={links.huggingface}>Hugging Face</a>
          <a href={links.cv}>{d.contact.cv}</a>
        </div>
      </div>
    </section>
  );
}
