import Link from "next/link";
import type { CaseId } from "@/content/cases";
import { links, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import { Mark } from "./Mark";

/** On a project's own page, the links lead back to the home page. */
export function Header({ d, lang, project }: { d: Dict; lang: Locale; project?: CaseId }) {
  const other = lang === "en" ? "ar" : "en";
  const home = project ? `/${lang}` : "";
  return (
    <header className="cobalt">
      <div className="in bar">
        <a href={`${home}#top`} aria-label={d.nav.home} className="bar-mark"><Mark /></a>
        <nav aria-label={d.nav.label} className="bar-nav">
          <a href={`${home}#projects`}>{d.nav.projects}</a>
          <a href={`${home}#wins`}>{d.nav.wins}</a>
          <a href={`${home}#path`}>{d.nav.path}</a>
          <a href="#contact">{d.nav.contact}</a>
        </nav>
        <div className="bar-tools">
          <Link href={project ? `/${other}/work/${project}` : `/${other}`} hrefLang={other} lang={other} aria-label={d.nav.switchLabel} className="tool tool-deep">{d.nav.switchTo}</Link>
          <a href={links.cv} className="tool tool-white">{d.nav.cv}</a>
        </div>
      </div>
    </header>
  );
}
