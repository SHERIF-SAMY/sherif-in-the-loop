import { notFound } from "next/navigation";
import { caseIds, caseView, smallProjects } from "@/content/cases";
import { hasLocale } from "@/content/site";
import { sourceCards } from "@/content/sources";
import { testDots } from "@/content/tests";
import { getDict } from "@/content/ui";
import { Assistant } from "@/components/Assistant";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Projects } from "@/components/Projects";
import { Contact, Path, Wins } from "@/components/Rest";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);
  const { golden, red } = testDots(lang);
  return (
    <div className="page">
      <a className="skip" href="#main">{d.skip}</a>
      <Header d={d} lang={lang} />
      <main id="main">
        <Hero d={d} />
        <Projects
          lang={lang}
          t={d.projects}
          cases={caseIds.map((id) => caseView(id, lang))}
          more={smallProjects(lang)}
          firstRun={{ golden: golden.map((x) => !!x.note), red: red.map((x) => !!x.note) }}
        />
        <Wins d={d} lang={lang} />
        <Path d={d} lang={lang} />
        <Contact d={d} />
      </main>
      <Assistant a={d.assistant} lang={lang} sources={sourceCards(lang)} />
    </div>
  );
}
