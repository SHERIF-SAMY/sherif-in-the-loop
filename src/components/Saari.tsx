import Image from "next/image";
import { caseView } from "@/content/cases";
import { links, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import cafe from "../../public/img/saari-cafe.webp";
import deadline from "../../public/img/saari-deadline.webp";
import flat from "../../public/img/saari-flat.webp";
import phone from "../../public/img/saari-phone.webp";
import { Evaluation } from "./Evaluation";
import { Chain, Facts } from "./parts";
import { SaariDates } from "./SaariDates";

const shots = [["flat", flat], ["cafe", cafe], ["phone", phone]] as const;

export function Saari({ d, lang }: { d: Dict; lang: Locale }) {
  const s = d.saari;
  return (
    <section id="saari" data-sec="saari" className="sky">
      <div className="in project">
        <h1 className="title">{s.title}</h1>
        <p className="lead">{s.lead}</p>
        <Facts items={[
          { label: d.fields.what, value: s.what },
          { label: d.fields.status, value: s.status },
          { label: d.fields.built, value: s.built },
        ]} />
        <div className="saari">
          <SaariDates t={s.dates} />
          <figure>
            <a href={deadline.src}><Image src={deadline} alt={s.deadline.alt} sizes="(max-width: 760px) 90vw, 680px" /></a>
            <figcaption>{s.deadline.caption}</figcaption>
            <div className="actions">
              <a href={links.saari} className="btn btn-ink">{s.code}</a>
              <a href={links.saariMap} className="link">{s.map}</a>
            </div>
          </figure>
        </div>
        <h3 className="shots-title">{s.shotsTitle}</h3>
        <p className="shots-text">{s.shotsText}</p>
        <div className="shots">
          {shots.map(([id, img]) => (
            <figure key={id}>
              <a href={img.src}><Image src={img} alt={s.shots[id].alt} sizes="(max-width: 760px) 90vw, 560px" /></a>
              <figcaption><strong>{s.shots[id].title}</strong>{s.shots[id].text}</figcaption>
            </figure>
          ))}
        </div>
        <Chain steps={s.steps} label={s.stepsLabel} />
        <Evaluation c={caseView("saari", lang)} t={d.projects} />
        <p className="saari-note">{s.note}</p>
      </div>
    </section>
  );
}
