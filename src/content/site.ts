// Single source of truth for everything the site (and later the assistant) says about Sherif.
// Every number here must be real. If a number is not known, leave it out.

export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const hasLocale = (v: string): v is Locale => (locales as readonly string[]).includes(v);

export const links = {
  email: "sherif.ai.nlp@gmail.com",
  linkedin: "https://www.linkedin.com/in/sherifsamyabdel-karem/",
  github: "https://github.com/SHERIF-SAMY",
  huggingface: "https://huggingface.co/sherif-911",
  cv: "/Sherif_Samy_AI_Engineer_CV.pdf",
};

type L = Record<Locale, string>;

export type Project = {
  slug: string;
  name: L;
  kind: L;
  problem: L;
  built: L;
  result?: L;
  stack: string[];
  repo?: string;
  live?: string;
  image?: { src: string; alt: L; w: number; h: number };
  chart?: "renthub";
};

export const projects: Project[] = [
  {
    slug: "renthub",
    name: { en: "RentHub AI", ar: "RentHub AI" },
    kind: { en: "Graduation project", ar: "مشروع التخرج" },
    problem: {
      en: "Renting on a marketplace meant filters, forms and back-and-forth with support.",
      ar: "الإيجار على المنصة كان معناه فلاتر وفورمز ورسايل كتير مع الدعم.",
    },
    built: {
      en: "An Arabic/English assistant that searches, books and cancels rentals in conversation, wired into the .NET backend with JWT auth and parameterized SQL.",
      ar: "مساعد عربي/إنجليزي بيدور ويحجز ويلغي الإيجار بالكلام، متوصل بالـ .NET backend بـ JWT و SQL آمن.",
    },
    result: {
      en: "Made the pipeline fully async: 10 concurrent users served in 2.8s instead of 18.3s (6.6x).",
      ar: "خليت الـ pipeline كله async: 10 مستخدمين في نفس الوقت اتخدموا في 2.8 ثانية بدل 18.3 (أسرع 6.6 مرة).",
    },
    chart: "renthub",
    stack: ["FastAPI", "asyncio", "LangChain", "Groq", "SQL Server", ".NET"],
    repo: "https://github.com/SHERIF-SAMY/Graduation_Project_FCI",
  },
  {
    slug: "fine-tuning",
    name: { en: "LLM Fine-Tuning Pipeline", ar: "Pipeline لعمل Fine-Tuning" },
    kind: { en: "Learning project", ar: "مشروع تعلم" },
    problem: {
      en: "Understand the full path from raw data to a served fine-tuned model.",
      ar: "أفهم الطريق كله من الداتا لحد موديل متدرب وشغال كـ service.",
    },
    built: {
      en: "Distilled an instruction dataset, fine-tuned Qwen2.5 with LoRA in LLaMA Factory, tracked runs in W&B, served it with vLLM and load-tested it with Locust.",
      ar: "عملت instruction dataset بالـ distillation، ودربت Qwen2.5 بـ LoRA في LLaMA Factory، وتابعت التجارب في W&B، وشغلته بـ vLLM وعملت load test بـ Locust.",
    },
    stack: ["Qwen2.5", "LoRA", "LLaMA Factory", "W&B", "vLLM", "Locust"],
    repo: "https://github.com/SHERIF-SAMY/LLM-Finetuning",
  },
  {
    slug: "nl-to-sql",
    name: { en: "Natural Language to SQL", ar: "من الكلام لـ SQL" },
    kind: { en: "DEPI graduation project", ar: "مشروع تخرج DEPI" },
    problem: {
      en: "Business users can't write SQL, in Arabic or English.",
      ar: "اليوزر العادي مش بيعرف يكتب SQL، لا بالعربي ولا بالإنجليزي.",
    },
    built: {
      en: "An API that turns Arabic and English questions into safe SQL, keeps conversation memory, explains results in plain language and can answer with speech.",
      ar: "API بيحول الأسئلة العربي والإنجليزي لـ SQL آمن، فاكر المحادثة، بيشرح النتيجة بكلام بسيط، وممكن يرد بالصوت.",
    },
    stack: ["FastAPI", "LangChain", "Ollama", "LLaMA 3", "SQLAlchemy", "Docker"],
    repo: "https://github.com/SHERIF-SAMY/Graduation_Project_GEN_AI_DEPI",
  },
  {
    slug: "procurement-agents",
    name: { en: "Procurement Multi-Agent System", ar: "نظام Multi-Agent للمشتريات" },
    kind: { en: "Learning project", ar: "مشروع تعلم" },
    problem: {
      en: "Comparing products across stores by hand takes hours.",
      ar: "مقارنة المنتجات بين المواقع بإيدك بتاخد ساعات.",
    },
    built: {
      en: "CrewAI agents that write search queries, search the web, scrape product pages and produce an HTML procurement report, with Pydantic-validated outputs.",
      ar: "Agents بـ CrewAI بتكتب search queries، وتدور على النت، وتسحب بيانات المنتجات، وتطلع تقرير HTML، والـ outputs متأكد منها بـ Pydantic.",
    },
    stack: ["CrewAI", "Groq", "Tavily", "ScrapeGraph", "Pydantic", "AgentOps"],
    repo: "https://github.com/SHERIF-SAMY/agentic-procurement-system",
  },
  {
    slug: "booking-agent",
    name: { en: "AI Booking & Automation Agent", ar: "Agent للحجز والأتمتة" },
    kind: { en: "Automation project", ar: "مشروع أتمتة" },
    problem: {
      en: "A small business answered booking questions by hand on Telegram.",
      ar: "بيزنس صغير كان بيرد على أسئلة الحجز بإيده على Telegram.",
    },
    built: {
      en: "A Telegram assistant that answers from a RAG knowledge base and books through Google Calendar, Sheets and Gmail.",
      ar: "مساعد على Telegram بيرد من knowledge base بالـ RAG وبيحجز عن طريق Google Calendar و Sheets و Gmail.",
    },
    image: {
      src: "/img/booking-agent-workflow.webp",
      alt: { en: "The n8n workflow: Telegram trigger, AI agent, vector store and Google Workspace tools", ar: "الـ workflow في n8n: Telegram، والـ AI agent، والـ vector store، وأدوات Google Workspace" },
      w: 1191,
      h: 964,
    },
    stack: ["n8n", "RAG", "Supabase Vector", "HF Embeddings", "Telegram"],
    repo: "https://github.com/SHERIF-SAMY/AI-PersonalAssistant-N8N",
  },
];

export type Award = { event: string; field?: L; place: L; project: string; year: string; note?: L; image?: { src: string; alt: L } };

export const awards: Award[] = [
  { event: "Meta x Career 180, Techne Summit Alexandria", field: { en: "1,000+ startups", ar: "+1,000 ستارت أب" }, place: { en: "2nd", ar: "التاني" }, project: "Scoutriq", year: "2026", image: { src: "/img/award-techne.webp", alt: { en: "The Scoutriq team holding the 2nd place cheque at Techne Summit", ar: "فريق Scoutriq ماسك شيك المركز التاني في Techne Summit" } } },
  { event: "Cairo AI Hackathon", place: { en: "Funded", ar: "تمويل" }, project: "ScoutAI", year: "2025", note: { en: "EGP 100,000", ar: "100,000 جنيه" }, image: { src: "/img/award-cairo.webp", alt: { en: "The ScoutAI team holding the EGP 100,000 cheque at Cairo AI Hackathon", ar: "فريق ScoutAI ماسك شيك الـ 100,000 جنيه في Cairo AI Hackathon" } } },
  { event: "IC-ESI, AASTMT", field: { en: "175 teams", ar: "175 فريق" }, place: { en: "1st", ar: "الأول" }, project: "Arabic plate OCR", year: "2025", image: { src: "/img/award-icesi.webp", alt: { en: "Sherif holding the IC-ESI 2025 first place certificate and shield", ar: "شريف ماسك شهادة ودرع المركز الأول في IC-ESI 2025" } } },
  { event: "AI Vibes Hackathon, ITI Tanta", field: { en: "120+ teams", ar: "+120 فريق" }, place: { en: "1st", ar: "الأول" }, project: "ScoutAI", year: "2025", image: { src: "/img/award-vibes.webp", alt: { en: "The ScoutAI team with the 1st place cheque at AI Vibes Hackathon", ar: "فريق ScoutAI مع شيك المركز الأول في AI Vibes Hackathon" } } },
  { event: "AI Proto Hackathon, Creativa Tanta", place: { en: "1st", ar: "الأول" }, project: "ScoutAI", year: "2025", image: { src: "/img/award-proto.webp", alt: { en: "The ScoutAI team on stage behind the 1st place banner at AI Proto Hackathon", ar: "فريق ScoutAI على المسرح ورا لافتة المركز الأول في AI Proto Hackathon" } } },
  { event: "E-GNITE, Nile University", field: { en: "70+ teams", ar: "+70 فريق" }, place: { en: "2nd", ar: "التاني" }, project: "ScoutAI", year: "2025", note: { en: "EGP 20,000", ar: "20,000 جنيه" }, image: { src: "/img/award-egnite.webp", alt: { en: "The ScoutAI team holding the 2nd place cheque at E-GNITE, Nile University", ar: "فريق ScoutAI ماسك شيك المركز التاني في E-GNITE بجامعة النيل" } } },
];

export type Step = { when: L; what: L; where: L; detail: L };

export const path: Step[] = [
  {
    when: { en: "Jul 2024 – Nov 2026", ar: "يوليو 2024 – نوفمبر 2026" },
    what: { en: "AI & Cloud Representative", ar: "AI & Cloud Representative" },
    where: { en: "Huawei Cloud Northern Africa", ar: "Huawei Cloud شمال أفريقيا" },
    detail: { en: "Ran workshops, hackathons and technical sessions for developer communities.", ar: "نظمت ورش وهاكاثونات وجلسات تقنية لمجتمعات المطورين." },
  },
  {
    when: { en: "Jun – Dec 2025", ar: "يونيو – ديسمبر 2025" },
    what: { en: "Generative AI trainee", ar: "متدرب Generative AI" },
    where: { en: "Digital Egypt Pioneers (DEPI)", ar: "رواد مصر الرقمية (DEPI)" },
    detail: { en: "LLMs, prompt engineering, RAG, computer vision and GANs, ending with the NL-to-SQL project.", ar: "LLMs و prompt engineering و RAG و computer vision و GANs، وآخرها مشروع NL-to-SQL." },
  },
  {
    when: { en: "Aug – Sep 2025", ar: "أغسطس – سبتمبر 2025" },
    what: { en: "Generative AI trainee", ar: "متدرب Generative AI" },
    where: { en: "ITI x NVIDIA Deep Learning Institute", ar: "ITI x NVIDIA Deep Learning Institute" },
    detail: { en: "Hands-on NVIDIA DLI labs on RAG and LLM workflows.", ar: "لابات NVIDIA DLI عملية على RAG و LLM workflows." },
  },
  {
    when: { en: "Sep 2025 – now", ar: "سبتمبر 2025 – دلوقتي" },
    what: { en: "Co-founder & AI engineer", ar: "Co-founder و AI engineer" },
    where: { en: "Scoutriq", ar: "Scoutriq" },
    detail: { en: "Building the AI engine and production API that score youth players on training drills from a phone video.", ar: "ببني الـ AI engine والـ production API اللي بيقيموا اللاعيبة الصغيرين في التمارين من فيديو موبايل." },
  },
  {
    when: { en: "Jul 2026", ar: "يوليو 2026" },
    what: { en: "B.Sc. Computer & Information Science", ar: "بكالوريوس حاسبات ومعلومات" },
    where: { en: "Kafr El Sheikh University", ar: "جامعة كفر الشيخ" },
    detail: { en: "Graduated with RentHub AI as the graduation project.", ar: "اتخرجت ومشروع التخرج كان RentHub AI." },
  },
];

// Scoutriq: only Sherif's own work, from his technical reports and git history (Aug-Dec 2026).
export const scoutriq = {
  metrics: [
    { label: { en: "Answers that change between runs", ar: "إجابات بتتغير من run للتاني" }, before: 5 / 22, after: 2 / 24, beforeText: "5/22", afterText: "2/24", better: "lower" },
    { label: { en: "Coach feedback with the right gendered wording", ar: "feedback المدرب بصيغة المذكر/المؤنث الصح" }, before: 10 / 22, after: 22 / 22, beforeText: "10/22", afterText: "22/22", better: "higher" },
    { label: { en: "Camera problems blamed on the player", ar: "مشاكل كاميرا اتحسبت غلط على اللاعب" }, before: 3 / 6, after: 0 / 6, beforeText: "3/6", afterText: "0/6", better: "lower" },
  ],
  facts: [
    { value: "601 → 23 ms", label: { en: "event-loop block per /analyze request", ar: "وقف الـ event loop في كل request لـ /analyze" } },
    { value: "$0.0025", label: { en: "LLM cost per analysis (2 Gemini calls)", ar: "تكلفة الـ LLM لكل تحليل (2 Gemini calls)" } },
    { value: "11/11", label: { en: "regression videos reproduced exactly", ar: "فيديوهات regression بتطلع نفس النتيجة بالظبط" } },
    { value: "~42 GPU-h", label: { en: "for 2,000 videos a month with a nightly batch", ar: "لـ 2,000 فيديو في الشهر بالـ nightly batch" } },
  ],
};
