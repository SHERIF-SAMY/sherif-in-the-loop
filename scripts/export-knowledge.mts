// Exports the site's content (src/content) into agent/knowledge/site.json, the
// assistant's knowledge base. The site and the assistant read the same facts,
// so the assistant can't say something the site doesn't.
//
// Run: npm run knowledge   (CI fails if the committed file is out of date)

import { writeFileSync, mkdirSync } from "node:fs";
import { awards, links, locales, path, projects, scoutriq, type Locale } from "../src/content/site.ts";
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
    `${d.hero.name}, ${d.hero.role}.`,
    d.hero.line,
    d.meta.description,
    d.contact.lead,
  ], home);

  add("contact", lang, d.contact.title, [
    d.contact.lead,
    `Email: ${links.email}`,
    `LinkedIn: ${links.linkedin}`,
    `GitHub: ${links.github}`,
    `Hugging Face: ${links.huggingface}`,
    `CV (PDF): ${SITE}${links.cv}`,
  ], `${home}#contact`);

  const f = d.work.featured;
  add("scoutriq", lang, `${f.name}: ${f.kind}`, [
    f.lead,
    `${f.mineTitle}:`,
    ...f.mine.map((m) => `- ${m}`),
    f.teamNote,
    `${ar ? "الـ pipeline" : "Pipeline"}: ${f.pipeline.steps
      .map((s) => `${s.t} (${s.s}${s.who ? `, ${s.who === "me" ? f.pipeline.mineLabel : f.pipeline.teamLabel}` : ""})`)
      .join(" -> ")}`,
  ], `${home}#work`);

  add("scoutriq-results", lang, `${f.name}: ${f.chartTitle}`, [
    ...scoutriq.metrics.map((m) => `- ${m.label[lang]}: ${f.before} ${m.beforeText}, ${f.after} ${m.afterText}`),
    ...scoutriq.facts.map((x) => `- ${x.value}: ${x.label[lang]}`),
  ], `${home}#work`);

  for (const p of projects) {
    add(`project-${p.slug}`, lang, `${p.name[lang]} (${p.kind[lang]})`, [
      `${d.work.problem}: ${p.problem[lang]}`,
      `${d.work.built}: ${p.built[lang]}`,
      p.result && `${d.work.result}: ${p.result[lang]}`,
      p.chart === "renthub" && d.work.renthubChart.note,
      `Stack: ${p.stack.join(", ")}`,
      p.repo && `${d.work.code}: ${p.repo}`,
      p.live && `${d.work.live}: ${p.live}`,
    ], p.repo ?? `${home}#work`);
  }

  add("awards", lang, d.record.title, [
    d.record.lead,
    ...awards.map(
      (a) =>
        `- ${a.year}, ${a.event}: ${a.place[lang]}` +
        `${a.field ? ` (${a.field[lang]})` : ""}, ${ar ? "بمشروع" : "with"} ${a.project}${a.note ? `, ${a.note[lang]}` : ""}`,
    ),
  ], `${home}#record`);

  add("path", lang, d.path.title, path.map((s) => `- ${s.when[lang]}: ${s.what[lang]}, ${s.where[lang]}. ${s.detail[lang]}`), `${home}#path`);
}

mkdirSync("agent/knowledge", { recursive: true });
// The only URLs the assistant may send (get_links). It can't write a URL itself.
const registry = {
  email: { label: { en: "Email", ar: "الإيميل" }, url: `mailto:${links.email}` },
  linkedin: { label: { en: "LinkedIn", ar: "LinkedIn" }, url: links.linkedin },
  github: { label: { en: "GitHub", ar: "GitHub" }, url: links.github },
  huggingface: { label: { en: "Hugging Face", ar: "Hugging Face" }, url: links.huggingface },
  cv: { label: { en: "CV (PDF)", ar: "الـ CV (PDF)" }, url: `${SITE}${links.cv}` },
  site: { label: { en: "Portfolio", ar: "البورتفوليو" }, url: SITE },
  ...Object.fromEntries(
    projects
      .filter((p) => p.repo)
      .map((p) => [p.slug, { label: { en: `${p.name.en} on GitHub`, ar: `${p.name.ar} على GitHub` }, url: p.repo }]),
  ),
};

writeFileSync("agent/knowledge/site.json", JSON.stringify({ source: "src/content", links: registry, docs }, null, 2) + "\n");
console.log(`agent/knowledge/site.json: ${docs.length} docs`);
