import Link from "next/link";
import type { Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ d, lang }: { d: Dict; lang: Locale }) {
  const other = lang === "en" ? "ar" : "en";
  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link href={`/${lang}`} className="mark" aria-label={d.hero.name}>
          <span>SS</span>
        </Link>
        <nav aria-label="Main">
          <ul className="nav">
            <li><a href="#work">{d.nav.work}</a></li>
            <li><a href="#record">{d.nav.record}</a></li>
            <li><a href="#path">{d.nav.path}</a></li>
            <li><a href="#contact">{d.nav.contact}</a></li>
          </ul>
        </nav>
        <div className="header-tools">
        <ThemeToggle label={d.nav.theme} />
        <Link href={`/${other}`} hrefLang={other} lang={other} className="lang" aria-label={d.nav.switchLabel}>
          {d.nav.switchTo}
        </Link>
        </div>
      </div>
    </header>
  );
}
