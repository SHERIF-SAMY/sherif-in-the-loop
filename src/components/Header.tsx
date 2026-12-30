import Link from "next/link";
import { links, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import { Mark } from "./Mark";

export function Header({ d, lang }: { d: Dict; lang: Locale }) {
  const other = lang === "en" ? "ar" : "en";
  return (
    <header className="cobalt">
      <div className="in bar">
        <a href="#top" aria-label={d.nav.home} className="bar-mark"><Mark /></a>
        <nav aria-label={d.nav.label} className="bar-nav">
          <a href="#scoutriq">Scoutriq</a>
          <a href="#saari">{d.saari.title}</a>
          <a href="#renthub">RentHub AI</a>
          <a href="#site">{d.nav.site}</a>
          <a href="#wins">{d.nav.wins}</a>
          <a href="#contact">{d.nav.contact}</a>
        </nav>
        <div className="bar-tools">
          <Link href={`/${other}`} hrefLang={other} lang={other} aria-label={d.nav.switchLabel} className="tool tool-deep">{d.nav.switchTo}</Link>
          <a href={links.cv} className="tool tool-white">{d.nav.cv}</a>
        </div>
      </div>
    </header>
  );
}
