import Image from "next/image";
import { links, saariFacts, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import home from "../../public/img/saari-home.webp";
import { Chain, Facts, Numbers } from "./parts";
import { SaariDates } from "./SaariDates";

export function Saari({ d, lang }: { d: Dict; lang: Locale }) {
  const s = d.saari;
  return (
    <section id="saari" data-sec="saari" className="sky">
      <div className="in project">
        <h2 className="title">{s.title}</h2>
        <p className="lead">{s.lead}</p>
        <Facts items={[
          { label: d.fields.what, value: s.what },
          { label: d.fields.status, value: s.status },
          { label: d.fields.built, value: s.built },
        ]} />
        <div className="saari">
          <SaariDates t={s.dates} />
          <figure>
            <Image src={home} alt={s.imageAlt} sizes="(max-width: 760px) 90vw, 560px" />
            <figcaption>{s.caption}</figcaption>
            <div className="actions">
              <a href={links.saari} className="btn btn-ink">{s.code}</a>
              <a href={links.saariMap} className="link">{s.map}</a>
            </div>
          </figure>
        </div>
        <Chain steps={s.steps} label={s.stepsLabel} />
        <Numbers items={saariFacts.map((f) => ({ value: f.value, label: f.label[lang] }))} />
        <p className="saari-note">{s.note}</p>
      </div>
    </section>
  );
}
