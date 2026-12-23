import { evals, links, type Locale } from "@/content/site";
import { testDots } from "@/content/tests";
import type { Dict } from "@/content/ui";
import { Chain, Facts, Numbers } from "./parts";
import { Tests } from "./Tests";

export function ThisSite({ d, lang }: { d: Dict; lang: Locale }) {
  const s = d.site;
  const f = s.facts;
  const { golden, red } = testDots(lang);
  return (
    <section id="site" data-sec="site" className="cobalt">
      <div className="in project">
        <h2 className="title">{s.title}</h2>
        <p className="lead">{s.lead}</p>
        <Facts items={[
          { label: d.fields.what, value: s.what },
          { label: d.fields.languages, value: s.languages },
          { label: d.fields.built, value: s.built },
        ]} />
        <Chain steps={s.steps} label={s.stepsLabel} />
        <h3 className="subtitle">{s.testTitle}</h3>
        <p className="tests-lead">{s.testText} <a href={links.site}>{s.code}</a></p>
        <Tests
          groups={[
            { id: "golden", title: s.golden, note: s.goldenNote, score: evals.golden.score, dots: golden.map((x, i) => ({ ...x, name: s.questionOf(i + 1) })) },
            { id: "red", title: s.red, note: s.redNote, score: evals.redteam.score, dots: red.map((x, i) => ({ ...x, name: s.attemptOf(i + 1) })) },
          ]}
          start={25} // a question he got wrong himself at first
          must={s.must}
          wrong={s.wrong}
        />
        <Numbers items={[
          { value: String(evals.unitTests), label: f.unit },
          { value: f.blockedValue(evals.blockedByGuard), label: f.blocked },
          { value: "0", label: f.ungrounded },
          { value: f.p95Value(evals.p95Seconds), label: f.p95 },
        ]} />
      </div>
    </section>
  );
}
