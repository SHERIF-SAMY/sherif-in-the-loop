// The card shown under an answer, for each knowledge document the assistant can cite.

import { links, projects, type Locale } from "./site.ts";
import { getDict } from "./ui.ts";

type Card = { label: string; url: string };

export function sourceCards(lang: Locale): Record<string, Card> {
  const s = getDict(lang).assistant.sources;
  const onGitHub = (name: string) => (lang === "ar" ? `${name} على GitHub` : `${name} on GitHub`);
  return {
    profile: { label: s.top, url: "#top" },
    contact: { label: s.contact, url: "#contact" },
    scoutriq: { label: s.scoutriq, url: "#scoutriq" },
    "scoutriq-results": { label: s.scoutriq, url: "#scoutriq" },
    "project-renthub": { label: onGitHub("RentHub AI"), url: links.renthub },
    "project-saari": { label: onGitHub(getDict(lang).saari.title), url: links.saari },
    "saari-results": { label: onGitHub(getDict(lang).saari.title), url: links.saari },
    "this-site": { label: s.site, url: links.site },
    skills: { label: s.cv, url: links.cv },
    training: { label: s.cv, url: links.cv },
    awards: { label: s.wins, url: "#wins" },
    path: { label: s.path, url: "#path" },
    ...Object.fromEntries(projects.map((p) => [`project-${p.slug}`, { label: onGitHub(p.name[lang]), url: p.repo }])),
  };
}
