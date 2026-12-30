// The card shown under an answer, for each knowledge document the assistant can cite.

import { links, projects, type Locale } from "./site.ts";
import { getDict } from "./ui.ts";

type Card = { label: string; url: string };

/** `here` is the case page the visitor is on, if any: its own section is linked in place. */
export function sourceCards(lang: Locale, here?: string): Record<string, Card> {
  const s = getDict(lang).assistant.sources;
  const onGitHub = (name: string) => (lang === "ar" ? `${name} على GitHub` : `${name} on GitHub`);
  const at = (id: string) => (!here || here === id ? `#${id}` : `/${lang}#${id}`);
  return {
    profile: { label: s.top, url: at("top") },
    contact: { label: s.contact, url: at("contact") },
    scoutriq: { label: s.scoutriq, url: at("scoutriq") },
    "scoutriq-results": { label: s.scoutriq, url: at("scoutriq") },
    "project-renthub": { label: onGitHub("Rental Hub"), url: links.renthub },
    "project-saari": { label: onGitHub(getDict(lang).saari.title), url: links.saari },
    "saari-results": { label: onGitHub(getDict(lang).saari.title), url: links.saari },
    "this-site": { label: s.site, url: links.site },
    skills: { label: s.cv, url: links.cv },
    training: { label: s.cv, url: links.cv },
    awards: { label: s.wins, url: at("wins") },
    path: { label: s.path, url: at("path") },
    ...Object.fromEntries(projects.map((p) => [`project-${p.slug}`, { label: onGitHub(p.name[lang]), url: p.repo }])),
  };
}
