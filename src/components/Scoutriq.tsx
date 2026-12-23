import Image from "next/image";
import { scoutriqFacts, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import drill from "../../public/img/scoutriq-ttest-tracking.webp";
import { Chain, Facts, Numbers } from "./parts";

export function Scoutriq({ d, lang }: { d: Dict; lang: Locale }) {
  const s = d.scoutriq;
  return (
    <section id="scoutriq" data-sec="scoutriq" className="lime">
      <div className="in project">
        <h2 className="title">Scoutriq</h2>
        <p className="lead">{s.lead}</p>
        <Facts items={[
          { label: d.fields.what, value: s.what },
          { label: d.fields.part, value: s.part },
          { label: d.fields.since, value: s.since },
        ]} />
        <div className="shot">
          <div className="phone">
            <Image src={drill} alt={s.imageAlt} sizes="(max-width: 760px) 90vw, 640px" />
          </div>
          <p>{s.credit}</p>
        </div>
        <Chain steps={s.steps} label={s.stepsLabel} mineLabel={s.mineLabel} />
        <Numbers items={scoutriqFacts.map((f) => ({ value: f.value, label: f.label[lang] }))} />
      </div>
    </section>
  );
}
