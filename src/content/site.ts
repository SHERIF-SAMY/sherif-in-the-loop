// Facts shown on the site: links, projects, competitions, path and test results.
// Page wording lives in ui.ts. The longer facts only the assistant uses live in knowledge.ts.
// Every number here must be real. If a number is not known, leave it out.

export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const hasLocale = (v: string): v is Locale => (locales as readonly string[]).includes(v);

export type L = Record<Locale, string>;

export const links = {
  email: "sherif.ai.nlp@gmail.com",
  linkedin: "https://www.linkedin.com/in/sherifsamyabdel-karem/",
  github: "https://github.com/SHERIF-SAMY",
  huggingface: "https://huggingface.co/sherif-911",
  cv: "/Sherif_Samy_AI_Engineer_CV.pdf",
  renthub: "https://github.com/SHERIF-SAMY/Graduation_Project_FCI",
  site: "https://github.com/SHERIF-SAMY/sherif-in-the-loop",
  saari: "https://github.com/SHERIF-SAMY/Saari-tax-RAG",
  saariMap: "https://sherif-samy.github.io/Saari-tax-RAG/",
};

// Scoutriq: only Sherif's own work, from his technical reports and git history (Aug-Dec 2026).
export const scoutriqFacts: { value: string; label: L }[] = [
  { value: "23 ms", label: { en: "Server blocked per request, was 601 ms", ar: "وقت وقوف السيرفر في كل request، كان 601 ms" } },
  { value: "22/22", label: { en: "Feedback with the right gendered wording, was 10/22", ar: "feedback بصيغة المذكر أو المؤنث الصح، كان 10/22" } },
  { value: "0/6", label: { en: "Camera problems blamed on the player, was 3/6", ar: "مشاكل كاميرا اتحسبت على اللاعب، كانت 3/6" } },
  { value: "2/24", label: { en: "Answers that change between runs, was 5/22", ar: "إجابات بتتغير لما نعيد نفس الفيديو، كانت 5/22" } },
];

// Saari: from its EVALUATION.md, live version on the paid model, 2026-12-30.
export const saariFacts: { value: string; label: L }[] = [
  { value: "53/61", label: { en: "Answers marked fully right by a stronger model. A second run got 52", ar: "إجابات موديل أقوى حكم إنها صح بالكامل. والـ run التاني جاب 52" } },
  { value: "8/8", label: { en: "Questions it had to decline, and did, in both runs", ar: "أسئلة كان لازم يعتذر عنها، واعتذر، في الـ run الأول والتاني" } },
  { value: "94.3%", label: { en: "Of the articles an answer needs reach the model", ar: "من المواد اللي الإجابة محتاجاها بتوصل للموديل" } },
  { value: "98.2%", label: { en: "Of its claims are backed by the articles it cites", ar: "من كلامه ليه سند في المواد اللي بيستشهد بيها" } },
];

// RentHub load test: 10 concurrent users, simulated LLM latency, live database.
export const race = { slow: 18.3, fast: 2.8, users: 10 };

export type Project = {
  slug: string;
  repo: string;
  stack: string[];
  /** Name used in the assistant's knowledge and on link cards. */
  name: L;
  kind: L;
  /** Short title and text on the page. */
  title: L;
  text: L;
  /** Fuller description for the assistant. */
  built: L;
};

// The four smaller projects. Scoutriq, Saari, RentHub and this site have their own sections.
export const projects: Project[] = [
  {
    slug: "nl-to-sql",
    repo: "https://github.com/SHERIF-SAMY/Graduation_Project_GEN_AI_DEPI",
    stack: ["FastAPI", "LangChain", "Ollama", "LLaMA 3", "Docker"],
    name: { en: "Natural Language to SQL", ar: "من الكلام لـ SQL" },
    kind: { en: "DEPI graduation project, team project", ar: "مشروع تخرج DEPI، شغل فريق" },
    title: { en: "Questions into SQL", ar: "أسئلة بتتحول لـ SQL" },
    text: {
      en: "Ask a database in Arabic or English. A local LLaMA 3 writes the query, remembers the conversation and explains the result in plain words.",
      ar: "اسأل الداتابيز بالعربي أو الإنجليزي. موديل LLaMA 3 محلي بيكتب الـ query، وفاكر المحادثة، وبيشرح النتيجة بكلام بسيط.",
    },
    built: {
      en: "Sherif built the API of this team project (the frontend was built by the frontend team). It turns Arabic or English questions into SQL Server queries with a local LLaMA 3 model running on Ollama, keeps conversation memory, and explains the results in plain language. Containerized with Docker, with SQLAlchemy for the database layer.",
      ar: "شريف عمل الـ API بتاع المشروع ده (الـ frontend عمله فريق الـ frontend). بيحول الأسئلة العربي والإنجليزي لـ SQL Server queries بموديل LLaMA 3 محلي شغال على Ollama، وفاكر المحادثة، وبيشرح النتيجة بكلام بسيط. متشغل بـ Docker، والتعامل مع الداتابيز بـ SQLAlchemy.",
    },
  },
  {
    slug: "fine-tuning",
    repo: "https://github.com/SHERIF-SAMY/LLM-Finetuning",
    stack: ["LLaMA Factory", "W&B", "vLLM", "Locust"],
    name: { en: "LLM Fine-Tuning Pipeline", ar: "Pipeline لعمل Fine-Tuning" },
    kind: { en: "Learning project", ar: "مشروع تعلم" },
    title: { en: "A fine-tuned model, end to end", ar: "موديل متدرّب من الأول للآخر" },
    text: {
      en: "Built the dataset, trained Qwen2.5 with LoRA, served it with vLLM and load-tested it.",
      ar: "عملت الداتا، ودرّبت Qwen2.5 بـ LoRA، وشغّلته بـ vLLM، وعملت عليه load test.",
    },
    built: {
      en: "A learning project to go through the full path from raw data to a served model. He distilled an instruction dataset, fine-tuned Qwen2.5 with LoRA in LLaMA Factory, tracked the runs in Weights & Biases, served the model with vLLM and load-tested it with Locust.",
      ar: "مشروع تعلم علشان يمشي الطريق كله من الداتا الخام لحد موديل شغال كـ service. عمل instruction dataset بالـ distillation، ودرّب Qwen2.5 بـ LoRA في LLaMA Factory، وتابع التجارب في Weights & Biases، وشغّل الموديل بـ vLLM، وعمل عليه load test بـ Locust.",
    },
  },
  {
    slug: "procurement-agents",
    repo: "https://github.com/SHERIF-SAMY/agentic-procurement-system",
    stack: ["CrewAI", "Groq", "Tavily", "Pydantic"],
    name: { en: "Procurement Multi-Agent System", ar: "نظام Multi-Agent للمشتريات" },
    kind: { en: "Learning project", ar: "مشروع تعلم" },
    title: { en: "Agents that shop around", ar: "Agents بتلف على المحلات" },
    text: {
      en: "They search the web, read product pages and hand back a procurement report.",
      ar: "بتدوّر على النت، وتقرا صفحات المنتجات، وترجعلك بتقرير مشتريات.",
    },
    built: {
      en: "A crew of CrewAI agents (search query writing, web search, product extraction, report writing) that compares products across e-commerce sites and writes an HTML procurement report. Search runs on Tavily, page extraction on ScrapeGraph, the models on Groq. Every agent's output is validated with Pydantic, and runs are monitored with AgentOps.",
      ar: "فريق agents بـ CrewAI (كتابة الـ search queries، والبحث على النت، واستخراج بيانات المنتجات، وكتابة التقرير) بيقارن المنتجات بين مواقع البيع وبيطلع تقرير مشتريات HTML. البحث بـ Tavily، واستخراج الصفحات بـ ScrapeGraph، والموديلات على Groq. مخرجات كل agent بتتراجع بـ Pydantic، والتشغيل متابَع بـ AgentOps.",
    },
  },
  {
    slug: "booking-agent",
    repo: "https://github.com/SHERIF-SAMY/AI-PersonalAssistant-N8N",
    stack: ["n8n", "RAG", "Supabase Vector"],
    name: { en: "AI Booking & Automation Agent", ar: "Agent للحجز والأتمتة" },
    kind: { en: "Automation project", ar: "مشروع أتمتة" },
    title: { en: "Bookings on Telegram", ar: "حجوزات على Telegram" },
    text: {
      en: "Answers a small business's customers from its own documents and books them into Google Calendar.",
      ar: "بيرد على عملاء بيزنس صغير من مستنداته، وبيحجزلهم على Google Calendar.",
    },
    built: {
      en: "A small business used to answer booking questions by hand on Telegram. Sherif built an n8n workflow with an AI agent that answers from the business's own documents (RAG on Supabase Vector) and books through Google Calendar, Sheets and Gmail.",
      ar: "بيزنس صغير كان بيرد على أسئلة الحجز بإيده على Telegram. شريف عمل workflow على n8n فيه AI agent بيرد من مستندات البيزنس نفسه (RAG على Supabase Vector) وبيحجز عن طريق Google Calendar وSheets وGmail.",
    },
  },
];

export type Award = {
  event: string;
  project: string;
  year: string;
  place: L;
  /** Shown instead of the place when the prize is the news. */
  headline?: L;
  field?: L;
  prize?: L;
  image: { src: string; alt: L; focus: string };
};

export const awards: Award[] = [
  {
    event: "Meta x Career 180, Techne Summit",
    project: "Scoutriq",
    year: "2026",
    place: { en: "2nd", ar: "التاني" },
    field: { en: "over 1,000 startups", ar: "أكتر من 1,000 startup" },
    image: { src: "/img/award-techne.webp", focus: "center 62%", alt: { en: "The Scoutriq team holding the 2nd place cheque at Techne Summit", ar: "فريق Scoutriq ماسك شيك المركز التاني في Techne Summit" } },
  },
  {
    event: "Cairo AI Hackathon",
    project: "ScoutAI",
    year: "2025",
    place: { en: "funded", ar: "تمويل" },
    headline: { en: "EGP 100,000", ar: "100,000 جنيه" },
    prize: { en: "EGP 100,000", ar: "100,000 جنيه" },
    image: { src: "/img/award-cairo.webp", focus: "center 60%", alt: { en: "The ScoutAI team holding the EGP 100,000 cheque", ar: "فريق ScoutAI ماسك شيك الـ 100,000 جنيه" } },
  },
  {
    event: "IC-ESI, AASTMT",
    project: "Plate OCR",
    year: "2025",
    place: { en: "1st", ar: "الأول" },
    field: { en: "175 teams", ar: "175 فريق" },
    image: { src: "/img/award-icesi.webp", focus: "center 22%", alt: { en: "Sherif holding the IC-ESI certificate and shield", ar: "شريف ماسك شهادة ودرع IC-ESI" } },
  },
  {
    event: "AI Vibes, ITI Tanta",
    project: "ScoutAI",
    year: "2025",
    place: { en: "1st", ar: "الأول" },
    field: { en: "120+ teams", ar: "أكتر من 120 فريق" },
    image: { src: "/img/award-vibes.webp", focus: "center 30%", alt: { en: "The ScoutAI team with the 1st place cheque at AI Vibes", ar: "فريق ScoutAI مع شيك المركز الأول في AI Vibes" } },
  },
  {
    event: "AI Proto, Creativa Tanta",
    project: "ScoutAI",
    year: "2025",
    place: { en: "1st", ar: "الأول" },
    image: { src: "/img/award-proto.webp", focus: "center 60%", alt: { en: "The ScoutAI team behind the 1st place banner at AI Proto", ar: "فريق ScoutAI ورا لافتة المركز الأول في AI Proto" } },
  },
  {
    event: "E-GNITE, Nile University",
    project: "ScoutAI",
    year: "2025",
    place: { en: "2nd", ar: "التاني" },
    field: { en: "70+ teams", ar: "أكتر من 70 فريق" },
    prize: { en: "EGP 20,000", ar: "20,000 جنيه" },
    image: { src: "/img/award-egnite.webp", focus: "center 50%", alt: { en: "The ScoutAI team holding the 2nd place cheque at E-GNITE", ar: "فريق ScoutAI ماسك شيك المركز التاني في E-GNITE" } },
  },
];

export type Step = { when: L; what: L; where: L; detail: L };

// Newest first.
export const path: Step[] = [
  {
    when: { en: "Sep 2025 to now", ar: "من سبتمبر 2025 لحد دلوقتي" },
    what: { en: "Co-founder and AI engineer", ar: "مؤسس مشارك وAI engineer" },
    where: { en: "Scoutriq", ar: "Scoutriq" },
    detail: {
      en: "Remote. Builds the LLM judge-and-coach layer and the production API that turn a phone video of a training drill into feedback for the player and the coach.",
      ar: "عن بُعد. بيبني طبقة الـ LLM judge والـ coach والـ production API اللي بيحولوا فيديو تمرين متصور بالموبايل لـ feedback للاعب وللمدرب.",
    },
  },
  {
    when: { en: "Jul 2026", ar: "يوليو 2026" },
    what: { en: "B.Sc. Computer and Information Science", ar: "بكالوريوس حاسبات ومعلومات" },
    where: { en: "Kafr El Sheikh University", ar: "جامعة كفر الشيخ" },
    detail: { en: "Graduated with RentHub AI as the graduation project.", ar: "اتخرج ومشروع التخرج كان RentHub AI." },
  },
  {
    when: { en: "Jul 2024 to Nov 2026", ar: "يوليو 2024 لـ نوفمبر 2026" },
    what: { en: "AI and Cloud Representative", ar: "AI and Cloud Representative" },
    where: { en: "Huawei Cloud Northern Africa", ar: "Huawei Cloud شمال أفريقيا" },
    detail: {
      en: "Cairo. Promoted Huawei Cloud's AI and cloud services in developer communities, and supported the organization of AI workshops, hackathons and technical sessions.",
      ar: "القاهرة. عرّف مجتمعات المطورين بخدمات الـ AI والـ cloud بتاعة Huawei Cloud، وشارك في تنظيم ورش AI وهاكاثونات وجلسات تقنية.",
    },
  },
  {
    when: { en: "Jun to Dec 2025", ar: "يونيو لـ ديسمبر 2025" },
    what: { en: "Generative AI trainee", ar: "متدرب Generative AI" },
    where: { en: "Digital Egypt Pioneers (DEPI)", ar: "رواد مصر الرقمية (DEPI)" },
    detail: {
      en: "LLMs, prompt engineering, RAG, computer vision, GANs and transfer learning, ending with the natural-language-to-SQL project.",
      ar: "LLMs وprompt engineering وRAG وcomputer vision وGANs وtransfer learning، وآخرها مشروع تحويل الكلام لـ SQL.",
    },
  },
  {
    when: { en: "Aug to Sep 2025", ar: "أغسطس لـ سبتمبر 2025" },
    what: { en: "Generative AI trainee", ar: "متدرب Generative AI" },
    where: { en: "ITI with NVIDIA Deep Learning Institute", ar: "ITI مع NVIDIA Deep Learning Institute" },
    detail: { en: "Hands-on NVIDIA DLI labs on prompt engineering, RAG and LLM workflows.", ar: "لابات NVIDIA DLI عملية على prompt engineering وRAG وLLM workflows." },
  },
];

// How the assistant is tested. The questions come from agent/evals (see tests.json);
// update the numbers here after every full run.
export const evals = {
  golden: { score: "40/40", first: 36 },
  redteam: { score: "30/30", first: 26 },
  unitTests: 127,
  blockedByGuard: 15,
  p95Seconds: 2.9,
};
