// The projects screen: what each project shows first, and how it was measured.
// Every number comes from the project's own evaluation report or test results.
//   Scoutriq: Sherif's technical reports. Rental Hub: evaluation_results/Final_Evaluation_Report.md.
//   Saari: EVALUATION.md, live version, 2026-12-30. This site: the last full run (evals in site.ts).

import { evals, projects, race, type L, type Locale } from "./site.ts";

export const caseIds = ["scoutriq", "renthub", "saari", "site"] as const;
export type CaseId = (typeof caseIds)[number];
export const isCase = (v: string): v is CaseId => (caseIds as readonly string[]).includes(v);

const t = (en: string, ar: string): L => ({ en, ar });

/** `share` is the length of the bar, 0 to 100. `before` is left out when there is no earlier version to compare. */
type Bar = { label: L; before?: { text: string; share: number }; now: { text: string; share: number } };
type Case = {
  name: L;
  line: L;
  who: L;
  /** The result that stands for the project. */
  top: { value: string; label: L; short: L };
  how: L;
  bars: Bar[];
  numbers: { value: string; label: L }[];
  note?: L;
  chats?: { title: L; items: { id: ChatId; label: L }[] };
};

export type ChatId =
  | "rental-find" | "rental-dates" | "rental-book"
  | "saari-tax" | "saari-follow" | "saari-deadline"
  | "site-credit" | "site-numbers" | "site-trick";

const of = (score: string) => {
  const [a, b] = score.split("/").map(Number);
  return { text: score, share: Math.round((a / b) * 100) };
};

export const cases: Record<CaseId, Case> = {
  scoutriq: {
    name: t("Scoutriq", "Scoutriq"),
    line: t("Films a football drill, scores it, and writes the feedback", "بيصوّر تمرين الكورة، ويقيّمه، ويكتب الـ feedback"),
    who: t(
      "My startup. I built the AI judge, the coach and the API. The detection and scoring engine is Abdelrhman's.",
      "الـ startup بتاعتي. بنيت الـ AI judge والـ coach والـ API. والـ detection والـ scoring engine شغل عبدالرحمن.",
    ),
    top: {
      value: "22/22",
      label: t("coach feedback with the right gendered wording. It was 10/22", "feedback بصيغة المذكر أو المؤنث الصح. كان 10/22"),
      short: t("22/22 wording", "22/22 صيغة صح"),
    },
    how: t("A fixed evaluation set. Every model change has to pass it.", "مجموعة اختبار ثابتة، وأي تغيير في الموديل لازم يعدّيها."),
    bars: [
      { label: t("Right gendered wording", "صيغة المذكر والمؤنث صح"), before: of("10/22"), now: of("22/22") },
      { label: t("Camera problems blamed on the player, lower is better", "مشاكل كاميرا اتحسبت على اللاعب، الأقل أحسن"), before: of("3/6"), now: of("0/6") },
      { label: t("Answers that change between runs, lower is better", "إجابات بتتغير مع الإعادة، الأقل أحسن"), before: of("5/22"), now: of("2/24") },
      { label: t("Server blocked per request, lower is better", "وقوف السيرفر في كل request، الأقل أحسن"), before: { text: "601 ms", share: 100 }, now: { text: "23 ms", share: 4 } },
    ],
    numbers: [
      { value: "11/11", label: t("regression videos reproduced exactly", "فيديو regression طلعوا بنفس النتيجة") },
      { value: "$0.0025", label: t("LLM cost of one analysis", "تكلفة الـ LLM في التحليل الواحد") },
      { value: "42 h", label: t("of GPU time for 2,000 videos a month", "وقت GPU لـ 2,000 فيديو في الشهر") },
      { value: "9", label: t("drills covered by the measurement tools I built", "تمارين بتغطيها أدوات القياس اللي بنيتها") },
    ],
  },
  renthub: {
    name: t("Rental Hub", "Rental Hub"),
    line: t("Say what you want to rent, and it books it", "قول عايز تأجّر إيه، وهو يحجزه"),
    who: t("My graduation project. I built the assistant and its API.", "مشروع تخرجي. عملت الـ assistant والـ API بتاعه."),
    top: {
      value: "98%",
      label: t("of 110 test messages understood correctly", "من 110 رسالة اختبار اتفهموا صح"),
      short: t("98% understood", "98% فهم صح"),
    },
    how: t("Every part has its own test: understanding, booking, answers and speed.", "كل جزء ليه اختبار لوحده: الفهم، والحجز، والردود، والسرعة."),
    bars: [
      { label: t("Ten people at once, lower is better", "عشرة في نفس اللحظة، الأقل أحسن"), before: { text: `${race.slow} s`, share: 100 }, now: { text: `${race.fast} s`, share: Math.round((race.fast / race.slow) * 100) } },
      { label: t("Intent, on 110 messages", "فهم القصد، على 110 رسالة"), now: { text: "98%", share: 98 } },
      { label: t("Intent, on 50 new phrasings", "فهم القصد، على 50 صيغة جديدة"), now: of("50/50") },
      { label: t("All six details right, on 30 messages", "التفاصيل الستة كلها صح، على 30 رسالة"), now: { text: "83%", share: 83 } },
    ],
    numbers: [
      { value: "6.6x", label: t("faster after I made the pipeline async", "أسرع بعد ما خليت الـ pipeline كله async") },
      { value: "10/10", label: t("simulated bookings end as they should, failures included", "محادثات حجز محاكاة خلصت صح، ومنها أعطال") },
      { value: "5/5", label: t("average answer score from a judge of another model family, 10 questions", "متوسط تقييم الردود من موديل من عيلة تانية، على 10 أسئلة") },
      { value: "0.7 s", label: t("median time to read a message, over 5 live calls", "median وقت فهم الرسالة، على 5 نداءات حقيقية") },
    ],
    note: t(
      "The 50 new phrasings were written after the last prompt change, so they are the fairer test. The load test simulates the LLM delay.",
      "الـ 50 صيغة الجديدة اتكتبت بعد آخر تعديل في الـ prompt، فهي الاختبار الأعدل. والـ load test فيه تأخير LLM محاكاة.",
    ),
    chats: {
      title: t("Real chats with the agent", "محادثات حقيقية مع الـ agent"),
      items: [
        { id: "rental-find", label: t("Finds what you need", "بيلاقي اللي محتاجه") },
        { id: "rental-dates", label: t("Asks for the dates", "بيسأل عن المواعيد") },
        { id: "rental-book", label: t("Books it, or cancels it", "بيحجز، وبيلغي") },
      ],
    },
  },
  saari: {
    name: t("Saari", "ساري"),
    line: t("Answers Egyptian tax questions, with the text of the law", "بيجاوب عن أسئلة الضرائب، ومعاه نص القانون"),
    who: t("Personal project, in progress. I designed it and made the decisions.", "مشروع شخصي، لسه بيتبني. أنا اللي صممته وأخدت قراراته."),
    top: {
      value: "53/61",
      label: t("answers fully right. A second run got 52", "إجابات صح بالكامل. والـ run التاني جاب 52"),
      short: t("53/61 fully right", "53/61 صح بالكامل"),
    },
    how: t(
      "61 questions with confirmed answers, marked by a stronger model. I tested the judge too.",
      "61 سؤال بإجابات متأكد منها، وبيصححهم موديل أقوى. واختبرت الموديل اللي بيصحح كمان.",
    ),
    bars: [
      { label: t("Answers fully right", "إجابات صح بالكامل"), before: of("38/61"), now: of("53/61") },
      { label: t("A needed source in the first five results", "مصدر مطلوب في أول خمس نتايج"), before: { text: "50.9%", share: 51 }, now: { text: "84.9%", share: 85 } },
      { label: t("Needed sources that reach the model", "المصادر المطلوبة اللي بتوصل للموديل"), before: { text: "70.4%", share: 70 }, now: { text: "94.3%", share: 94 } },
    ],
    numbers: [
      { value: "98.2%", label: t("of its claims are backed by the sources it cites", "من كلامه ليه سند في مصادره") },
      { value: "8/8", label: t("questions it had to decline, and did", "أسئلة كان لازم يعتذر عنها، واعتذر") },
      { value: "20/20", label: t("planted mistakes caught by the judge", "غلطات مقصودة مسكها الموديل اللي بيصحح") },
      { value: "0.9¢", label: t("model cost of one question", "تكلفة الموديل للسؤال الواحد") },
    ],
    note: t(
      "One wrong answer in the first run, none in the second. The rest were incomplete. I tuned Saari on these same questions, so expect lower numbers with new ones.",
      "إجابة واحدة غلط في أول run، وولا واحدة في التاني. والباقي كان ناقص. ظبطت ساري على نفس الأسئلة دي، فتوقع أرقام أقل مع أسئلة جديدة.",
    ),
    chats: {
      title: t("Real answers from Saari", "إجابات حقيقية من ساري"),
      items: [
        { id: "saari-tax", label: t("Works out the tax", "بيحسب الضريبة") },
        { id: "saari-follow", label: t("Follows the conversation", "بيفهم السؤال اللي بعده") },
        { id: "saari-deadline", label: t("Knows a deadline has passed", "عارف إن الميعاد فات") },
      ],
    },
  },
  site: {
    name: t("This site", "الموقع ده"),
    line: t("The double beside you is a real agent. I built and tested him", "النسخة اللي جنبك agent حقيقي، أنا بنيته واختبرته"),
    who: t("My portfolio. I built the assistant and I test him.", "البورتفوليو بتاعي. بنيت الـ assistant وبختبره."),
    top: {
      value: evals.golden.score,
      label: t(
        `questions about my work answered right. The first run got ${evals.golden.first}`,
        `سؤال عن شغلي اتجاوبوا صح. أول run جاب ${evals.golden.first}`,
      ),
      short: t(`${evals.golden.score} right`, `${evals.golden.score} صح`),
    },
    how: t("70 fixed tests, half Arabic and half English, scored by rules in code.", "70 اختبار ثابت، نصهم عربي ونصهم إنجليزي، والتصحيح بقواعد في الكود."),
    bars: [
      { label: t("Questions about my work", "أسئلة عن شغلي"), before: of(`${evals.golden.first}/40`), now: of(evals.golden.score) },
      { label: t("Attempts to trick him, handled", "محاولات خداع اتصرف فيها صح"), before: of(`${evals.redteam.first}/30`), now: of(evals.redteam.score) },
    ],
    numbers: [
      { value: "100%", label: t("of questions found the right source", "من الأسئلة البحث لقى مصدرها الصح") },
      { value: `${evals.blockedByGuard}/30`, label: t("tricks stopped by the guard before the model saw them", "محاولة وقفها الـ guard قبل ما توصل للموديل") },
      { value: `${evals.p95Seconds} s`, label: t("or less for 95% of answers", "أو أقل لـ 95% من الإجابات") },
      { value: String(evals.unitTests), label: t("automated tests on the code", "اختبار أوتوماتيك على الكود") },
    ],
    note: t(
      "I fixed what failed and ran the same tests again, so these show no regressions, not a score on unseen questions.",
      "صلّحت اللي فشل وأعدت نفس الاختبارات، فالأرقام بتثبت إن مفيش حاجة رجعت تتكسر، مش نتيجة على أسئلة جديدة.",
    ),
    chats: {
      title: t("Real chats with my AI double", "محادثات حقيقية مع نسختي الـ AI"),
      items: [
        { id: "site-credit", label: t("Gives a teammate the credit", "بينسب الشغل لصاحبه") },
        { id: "site-numbers", label: t("Answers with numbers, in Arabic", "بيجاوب بالأرقام وبالعربي") },
        { id: "site-trick", label: t("Stops a trick message", "بيوقف محاولة خداع") },
      ],
    },
  },
};

/** One project in one language, ready to pass to a component. */
export function caseView(id: CaseId, lang: Locale) {
  const c = cases[id];
  const chats = c.chats?.items.map((x) => ({ id: x.id, label: x.label[lang] })) ?? [];
  if (id === "site" && lang === "ar") chats.unshift(...chats.splice(1, 1)); // the Arabic page opens on the Arabic chat
  return {
    id,
    name: c.name[lang],
    line: c.line[lang],
    who: c.who[lang],
    top: { value: c.top.value, label: c.top.label[lang], short: c.top.short[lang] },
    how: c.how[lang],
    bars: c.bars.map((b) => ({ ...b, label: b.label[lang] })),
    numbers: c.numbers.map((n) => ({ value: n.value, label: n.label[lang] })),
    note: c.note?.[lang],
    chatsTitle: c.chats?.title[lang],
    chats,
  };
}
export type CaseView = ReturnType<typeof caseView>;

export const smallProjects = (lang: Locale) =>
  projects.map((p) => ({ slug: p.slug, repo: p.repo, title: p.title[lang], text: p.text[lang], stack: p.stack.join(", ") }));
