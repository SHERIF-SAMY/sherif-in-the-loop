import { caseView } from "@/content/cases";
import { evals, links, type Locale } from "@/content/site";
import { testDots } from "@/content/tests";
import type { Dict } from "@/content/ui";
import { Chats } from "./Chats";
import { Evaluation } from "./Evaluation";
import { Chain, Facts } from "./parts";
import { Tests } from "./Tests";

export function ThisSite({ d, lang }: { d: Dict; lang: Locale }) {
  const s = d.site;
  const c = caseView("site", lang);
  const { golden, red } = testDots(lang);
  return (
    <section id="site" data-sec="site" className="cobalt">
      <div className="in project">
        <h1 className="title">{s.title}</h1>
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
        <Chats c={c} t={d.projects} />
        <Evaluation c={c} t={d.projects} />
      </div>
    </section>
  );
}
