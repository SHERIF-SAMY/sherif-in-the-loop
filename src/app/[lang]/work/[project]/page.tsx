import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { caseIds, caseView, isCase } from "@/content/cases";
import { hasLocale } from "@/content/site";
import { sourceCards } from "@/content/sources";
import { getDict } from "@/content/ui";
import { Assistant } from "@/components/Assistant";
import { Header } from "@/components/Header";
import { RentHub } from "@/components/RentHub";
import { Contact } from "@/components/Rest";
import { Saari } from "@/components/Saari";
import { Scoutriq } from "@/components/Scoutriq";
import { ThisSite } from "@/components/ThisSite";

const SECTION = { scoutriq: Scoutriq, renthub: RentHub, saari: Saari, site: ThisSite };

export function generateStaticParams() {
  return caseIds.map((project) => ({ project }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/work/[project]">): Promise<Metadata> {
  const { lang, project } = await params;
  if (!hasLocale(lang) || !isCase(project)) return {};
  const c = caseView(project, lang);
  return {
    title: `${c.name} | ${getDict(lang).hero.name}`,
    description: c.line,
    alternates: { languages: { en: `/en/work/${project}`, ar: `/ar/work/${project}` } },
  };
}

/** The full story of one project. */
export default async function Case({ params }: PageProps<"/[lang]/work/[project]">) {
  const { lang, project } = await params;
  if (!hasLocale(lang) || !isCase(project)) notFound();
  const d = getDict(lang);
  const Section = SECTION[project];
  const next = caseIds[(caseIds.indexOf(project) + 1) % caseIds.length];
  return (
    <div className="page">
      <a className="skip" href="#main">{d.skip}</a>
      <Header d={d} lang={lang} project={project} />
      <main id="main">
        <Section d={d} lang={lang} />
        <nav className="ink" aria-label={d.projects.title}>
          <div className="in onward">
            <p>{d.projects.next}</p>
            <a href={`/${lang}/work/${next}`} className="onward-next">{caseView(next, lang).name}</a>
            <a href={`/${lang}#${project}`} className="link">{d.projects.back}</a>
          </div>
        </nav>
        <Contact d={d} />
      </main>
      <Assistant a={d.assistant} lang={lang} sources={sourceCards(lang, project)} start={project} />
    </div>
  );
}
