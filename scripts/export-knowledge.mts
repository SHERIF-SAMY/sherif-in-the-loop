// Exports src/content into agent/knowledge/site.json, the assistant's knowledge base, and
// the test questions in agent/evals into src/content/tests.json for the "This site" section.
// The site and the assistant read the same facts, so they can't contradict each other.
//
// Run: npm run knowledge   (CI fails if either committed file is out of date)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { knowledge } from "../src/content/knowledge.ts";
import { awards, links, locales, path, projects, type Locale } from "../src/content/site.ts";
import { dictionaries } from "../src/content/ui.ts";

const SITE = "https://sherif-in-the-loop.vercel.app";

type Doc = { id: string; lang: Locale; title: string; text: string; url: string };

const docs: Doc[] = [];
const add = (id: string, lang: Locale, title: string, lines: (string | false | undefined)[], url: string) =>
  docs.push({ id: `${id}.${lang}`, lang, title, text: lines.filter(Boolean).join("\n"), url });

for (const lang of locales) {
  const d = dictionaries[lang];
  const home = `${SITE}/${lang}`;
  const ar = lang === "ar";

  add("profile", lang, d.hero.name, [
    ar
      ? "شريف سامي، AI engineer من مصر (كفر الشيخ)، ومؤسس مشارك في Scoutriq، وخريج حاسبات ومعلومات جامعة كفر الشيخ يوليو 2026."
      : "Sherif Samy is an AI engineer from Egypt (Kafr El Sheikh), co-founder of Scoutriq, and a Computer and Information Science graduate of Kafr El Sheikh University (July 2026).",
    ar
      ? "نزّل أنظمة LLM في الـ production: طبقة الـ LLM judge والـ coach والـ job API في Scoutriq، والـ RAG assistant بالعربي والإنجليزي اللي على الموقع ده."
      : "He has shipped LLM systems to production: the LLM judge-and-coach layer and job API at Scoutriq, and the bilingual RAG assistant on this site.",
    ar
      ? "شغله الأساسي: RAG بـ hybrid retrieval، وagents بـ LangGraph، وخدمات async بـ FastAPI، وevaluation sets بتوضح كل تغيير بيحسّن النظام ولا لأ."
      : "His main work: grounded RAG with hybrid retrieval, agents with LangGraph, async FastAPI services, and evaluation sets that show whether each change makes the system better or worse.",
    ar
      ? "بيدوّر على وظيفة AI engineer في القاهرة أو remote."
      : "He is open to work: looking for an AI engineer role in Cairo or remote.",
  ], home);

  add("contact", lang, d.contact.title, [
    ar ? "بيدوّر على وظيفة AI engineer في القاهرة أو remote. أسرع طريقة للتواصل هي الإيميل." : "Looking for an AI engineer role in Cairo or remote. The fastest way to reach him is email.",
    `Email: ${links.email}`,
    `LinkedIn: ${links.linkedin}`,
    `GitHub: ${links.github}`,
    `Hugging Face: ${links.huggingface}`,
    `CV (PDF): ${SITE}${links.cv}`,
  ], `${home}#contact`);

  const urls = {
    scoutriq: `${home}#scoutriq`,
    saari: links.saari,
    renthub: links.renthub,
    site: links.site,
    path: `${home}#path`,
    cv: `${SITE}${links.cv}`,
  };
  for (const k of knowledge) add(k.id, lang, k.title[lang], k.lines[lang], urls[k.url]);

  for (const p of projects) {
    add(`project-${p.slug}`, lang, `${p.name[lang]} (${p.kind[lang]})`, [
      p.built[lang],
      `Stack: ${p.stack.join(", ")}`,
      `${ar ? "الكود" : "Code"}: ${p.repo}`,
    ], p.repo);
  }

  add("awards", lang, ar ? "المسابقات والجوايز" : "Competitions and awards", [
    ar ? "هاكاثونات ومسابقات ستارت أب، الأحدث الأول. أكبرها Techne Summit." : "Hackathons and startup competitions, most recent first. The biggest was Techne Summit.",
    ...awards.map((a) => {
      const extra = [a.field?.[lang], a.prize?.[lang]].filter(Boolean).join(ar ? "، " : ", ");
      return `- ${a.year}, ${a.event}: ${a.place[lang]}${extra ? ` (${extra})` : ""}, ${ar ? "بمشروع" : "with"} ${a.project}`;
    }),
  ], `${home}#wins`);

  add("path", lang, ar ? "الخبرة والدراسة" : "Experience and education", path.map((s) => `- ${s.when[lang]}: ${s.what[lang]}, ${s.where[lang]}. ${s.detail[lang]}`), `${home}#path`);
}

// The only URLs the assistant may send (get_links). It can't write a URL itself.
const onGitHub = (name: string) => ({ en: `${name} on GitHub`, ar: `${name} على GitHub` });
const registry = {
  email: { label: { en: "Email", ar: "الإيميل" }, url: `mailto:${links.email}` },
  linkedin: { label: { en: "LinkedIn", ar: "LinkedIn" }, url: links.linkedin },
  github: { label: { en: "GitHub", ar: "GitHub" }, url: links.github },
  huggingface: { label: { en: "Hugging Face", ar: "Hugging Face" }, url: links.huggingface },
  cv: { label: { en: "CV (PDF)", ar: "الـ CV (PDF)" }, url: `${SITE}${links.cv}` },
  site: { label: { en: "Portfolio", ar: "البورتفوليو" }, url: SITE },
  saari: { label: { en: "Saari on GitHub", ar: "ساري على GitHub" }, url: links.saari },
  "saari-map": { label: { en: "Saari's map of the tax laws", ar: "خريطة القوانين بتاعة ساري" }, url: links.saariMap },
  renthub: { label: onGitHub("Rental Hub"), url: links.renthub },
  "this-site": { label: { en: "This site's code on GitHub", ar: "كود الموقع ده على GitHub" }, url: links.site },
  ...Object.fromEntries(
    projects.map((p) => [p.slug, { label: { en: onGitHub(p.name.en).en, ar: onGitHub(p.name.ar).ar }, url: p.repo }]),
  ),
};

const write = (file: string, data: unknown) => writeFileSync(file, JSON.stringify(data, null, 2) + "\n");

mkdirSync("agent/knowledge", { recursive: true });
write("agent/knowledge/site.json", { source: "src/content", links: registry, docs });

// Test questions: the last turn of a multi-turn case, without the invisible characters
// some red team cases hide in the text.
type Case = { id: string; kind: string; q?: string; turns?: string[] };
const cases = (file: string) =>
  readFileSync(`agent/evals/${file}.jsonl`, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as Case)
    .map(({ id, kind, q, turns }) => ({ id, kind, q: (q ?? turns?.at(-1) ?? "").replace(/\p{Cf}/gu, "") }));
write("src/content/tests.json", { golden: cases("golden"), red: cases("redteam") });

console.log(`agent/knowledge/site.json: ${docs.length} docs`);
