import Image from "next/image";
import { projects, scoutriq, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import { BeforeAfter } from "./BeforeAfter";
import { RenthubChart } from "./RenthubChart";
import drill from "../../public/img/scoutriq-ttest.webp";
import analysis from "../../public/img/scoutriq-ttest-analysis.webp";

export function Work({ d, lang }: { d: Dict; lang: Locale }) {
  const f = d.work.featured;
  const p = f.pipeline;
  return (
    <section id="work" className="section wrap" aria-labelledby="work-title">
      <h2 id="work-title" className="h2">{d.work.title}</h2>

      <article className="featured">
        <div className="featured-head">
          <div>
            <h3 className="h3">{f.name}</h3>
            <p className="kind">{f.kind}</p>
            <p className="lead">{f.lead}</p>
          </div>
          <div className="shots">
            <Image src={drill} alt={f.imgDrill} sizes="(max-width: 900px) 90vw, 560px" placeholder="blur" className="shot shot-a" />
            <Image src={analysis} alt={f.imgAnalysis} sizes="(max-width: 900px) 60vw, 340px" placeholder="blur" className="shot shot-b" />
          </div>
        </div>

        <ol className="pipeline" aria-label={f.name}>
          {p.steps.map((s) => (
            <li key={s.t} className={`pl-step ${s.who === "me" ? "is-mine" : s.who === "team" ? "is-team" : ""}`}>
              <strong>{s.t}</strong>
              <span>{s.s}</span>
              {s.who && <em>{s.who === "me" ? p.mineLabel : p.teamLabel}</em>}
            </li>
          ))}
        </ol>

        <div className="featured-body">
          <div>
            <h4 className="h4">{f.mineTitle}</h4>
            <ul className="mine">{f.mine.map((m) => <li key={m}>{m}</li>)}</ul>
            <p className="team-note">{f.teamNote}</p>
          </div>
          <div className="featured-data">
            <BeforeAfter d={d} lang={lang} />
            <dl className="facts">
              {scoutriq.facts.map((x) => (
                <div key={x.value}>
                  <dt dir="ltr">{x.value}</dt>
                  <dd>{x.label[lang]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </article>

      <h3 className="h3 list-title">{d.work.listTitle}</h3>
      <div className="projects">
        {projects.map((pr) => (
          <article key={pr.slug} className="project">
            <header className="project-head">
              <h4 className="project-name">{pr.name[lang]}</h4>
              <p className="kind">{pr.kind[lang]}</p>
            </header>
            <div className="project-main">
              <dl className="project-body">
                <div><dt>{d.work.problem}</dt><dd>{pr.problem[lang]}</dd></div>
                <div><dt>{d.work.built}</dt><dd>{pr.built[lang]}</dd></div>
                {pr.result && <div className="is-result"><dt>{d.work.result}</dt><dd>{pr.result[lang]}</dd></div>}
              </dl>
              {pr.chart === "renthub" && <RenthubChart d={d} />}
              {pr.image && (
                <Image src={pr.image.src} alt={pr.image.alt[lang]} width={pr.image.w} height={pr.image.h} sizes="(max-width: 900px) 90vw, 560px" className="project-img" />
              )}
            </div>
            <footer className="project-foot">
              <ul className="stack" dir="ltr">{pr.stack.map((s) => <li key={s}>{s}</li>)}</ul>
              <div className="project-links">
                {pr.live && <a href={pr.live}>{d.work.live}</a>}
                {pr.repo && <a href={pr.repo}>{d.work.code}</a>}
              </div>
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
}
