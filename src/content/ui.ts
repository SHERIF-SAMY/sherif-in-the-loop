import type { Locale } from "./site";

const en = {
  dir: "ltr" as "ltr" | "rtl",
  meta: {
    title: "Sherif Samy, AI Engineer",
    description:
      "AI engineer building LLM, RAG, agent and vision-language systems in Arabic and English. Co-founder of Scoutriq.",
  },
  skip: "Skip to content",
  nav: { work: "Work", record: "Record", path: "Path", contact: "Contact", switchTo: "عربي", switchLabel: "اقرأ الموقع بالعربي", theme: "Switch light or dark mode" },
  hero: {
    name: "Sherif Samy",
    role: "AI engineer",
    line: "I build AI systems that leave the notebook: a vision-language engine that scores young footballers on training drills from a phone video, Arabic and English assistants that book and answer, and the APIs that keep them fast and cheap to run.",
    ctaWork: "See the work",
    ctaCv: "Download CV",
    photoAlt: "Portrait of Sherif Samy",
    detLabel: "Sherif Samy",
    detScore: "AI engineer",
  },
  assistant: {
    open: "Open my assistant",
    close: "Close",
    title: "Sherif's assistant",
    status: "Preview",
    greeting:
      "Hi, I'm Sherif's assistant. I can answer questions about his work, send you links, pass a message to him, or book a call on his calendar.",
    offline: "I couldn't reach my server just now. You can email Sherif at",
    busy: "I've answered a lot of questions today and hit my limit for now. You can email Sherif at",
    thinking: "Writing a reply",
    placeholder: "Ask about a project, or book a call",
    send: "Send",
    sample: {
      q: "Has he worked with async Python in production?",
      steps: [
        ["search_knowledge", "renthub, scoutriq", "142 ms"],
        ["get_links", "renthub", "8 ms"],
      ] as [string, string, string][],
      a: "Yes. In RentHub AI he made the chat pipeline async, which cut the time to serve 10 concurrent users from 18.3s to 2.8s. At Scoutriq he moved the blocking analysis off the event loop, from 601 ms to 23 ms per request.",
      link: "RentHub AI on GitHub",
    },
    chips: ["What did he build at Scoutriq?", "Book a 30-min interview", "Send him a message"],
  },
  work: {
    title: "Work",
    featured: {
      name: "Scoutriq",
      kind: "Co-founder & AI engineer, Sep 2025 to now",
      lead: "Scoutriq scores young football players on individual training drills (sprints, agility, dribbling, shooting, jumps and 1v1 duels) from a video recorded on a phone, then writes feedback for the player and the coach.",
      mineTitle: "What I built",
      mine: [
        "The judge and coach agent: Gemini judges the technique from video frames and calls the measurements through function calling, then writes the feedback. In the first engine (v2, Sep 2026) I also wrote the 16 measurement tools myself (speed, distance, angles, ball physics, duel events) for 9 drills.",
        "The production API around it: async jobs with a lease-based queue, workers in three priority lanes, bearer auth, idempotency keys, signed video links, and checks that reject a bad video before it reaches the GPU.",
        "Reliability and cost: timeouts and retries on every model call, pinned model weights, an 11-video regression set, per-call token and cost tracking, and a nightly batch instead of a GPU running all month.",
        "Every version deployed on RunPod with Docker and CUDA.",
      ],
      teamNote: "The production perception core and its sensor layer (pose, detection and the measurements the judge uses today) are built by my teammate Abdelrhman. I integrate them and build everything listed above.",
      pipeline: {
        steps: [
          { t: "Phone video", s: "uploaded by the academy", who: "" },
          { t: "Preflight checks", s: "size, duration, fps", who: "me" },
          { t: "Perception + sensors", s: "pose, detection, measurements", who: "team" },
          { t: "Gemini judge + coach", s: "LangGraph agent", who: "me" },
          { t: "Report", s: "player and coach", who: "me" },
        ],
        mineLabel: "Built by me",
        teamLabel: "Built by a teammate",
      },
      chartTitle: "Measured fixes to the judge and coach",
      before: "Before",
      after: "After",
      imgDrill: "Scoutriq drill cover for the T-test",
      imgAnalysis: "Annotated analysis frame from a T-test drill, with the player and cones detected",
    },
    listTitle: "Other projects",
    problem: "Problem",
    built: "What I built",
    result: "Result",
    code: "Code",
    live: "Live app",
    renthubChart: {
      title: "Time to serve 10 concurrent users",
      sync: "Sequential",
      async: "Async",
      note: "Load test with simulated LLM latency and a live database. Intent detection reached 80.9% accuracy on 110 test queries.",
    },
  },
  record: {
    title: "Record",
    lead: "Hackathons and startup competitions, most recent first.",
    noPhoto: "Photo coming",
  },
  path: { title: "Path" },
  contact: {
    title: "Let's talk",
    lead: "I'm looking for an AI engineer role in Cairo or remote. The fastest way to reach me is email.",
    cv: "Download CV (PDF)",
  },
  footer: "Built with Next.js. Content kept in one file the assistant also reads.",
};

export type Dict = typeof en;

const ar: Dict = {
  dir: "rtl",
  meta: {
    title: "شريف سامي، AI Engineer",
    description: "AI engineer ببني أنظمة LLM و RAG و agents و vision-language بالعربي والإنجليزي. Co-founder في Scoutriq.",
  },
  skip: "انتقل للمحتوى",
  nav: { work: "الشغل", record: "الإنجازات", path: "المسار", contact: "تواصل", switchTo: "English", switchLabel: "Read the site in English", theme: "بدّل بين الوضع الفاتح والغامق" },
  hero: {
    name: "شريف سامي",
    role: "AI engineer",
    line: "ببني أنظمة AI بتطلع من الـ notebook وتشتغل بجد: engine بيقيّم لاعيبة الكورة الصغيرين في التمارين من فيديو موبايل، ومساعدين بيحجزوا ويجاوبوا بالعربي والإنجليزي، والـ APIs اللي بتخليهم سريعين ورخاص في التشغيل.",
    ctaWork: "شوف الشغل",
    ctaCv: "حمّل الـ CV",
    photoAlt: "صورة شريف سامي",
    detLabel: "Sherif Samy",
    detScore: "AI engineer",
  },
  assistant: {
    open: "افتح المساعد",
    close: "اقفل",
    title: "مساعد شريف",
    status: "معاينة",
    greeting: "أهلاً، أنا مساعد شريف. أقدر أجاوبك عن شغله، وأبعتلك لينكات، وأوصله رسالتك، أو أحجزلك مكالمة على الكاليندر بتاعه.",
    offline: "معرفتش أوصل للسيرفر دلوقتي. تقدر تبعت لشريف إيميل على",
    busy: "جاوبت أسئلة كتير النهارده ووصلت للحد المسموح دلوقتي. تقدر تبعت لشريف إيميل على",
    thinking: "بكتب الرد",
    placeholder: "اسأل عن مشروع، أو احجز مكالمة",
    send: "ابعت",
    sample: {
      q: "اشتغل قبل كده بـ async Python في production؟",
      steps: [
        ["search_knowledge", "renthub, scoutriq", "142 ms"],
        ["get_links", "renthub", "8 ms"],
      ],
      a: "أيوه. في RentHub AI خلى الـ chat pipeline كله async، والوقت اللي بيخدم فيه 10 مستخدمين مع بعض نزل من 18.3 ثانية لـ 2.8. وفي Scoutriq شال التحليل اللي كان بيوقف الـ event loop، من 601 ms لـ 23 ms في كل request.",
      link: "RentHub AI على GitHub",
    },
    chips: ["عمل إيه في Scoutriq؟", "احجز interview نص ساعة", "ابعتله رسالة"],
  },
  work: {
    title: "الشغل",
    featured: {
      name: "Scoutriq",
      kind: "Co-founder و AI engineer، من سبتمبر 2025",
      lead: "Scoutriq بيقيّم لاعيبة الكورة الصغيرين في تمارين فردية (سرعة، رشاقة، مراوغة، تسديد، نط، وواحد ضد واحد) من فيديو متصور بالموبايل، وبعدها بيكتب feedback للاعب وللمدرب.",
      mineTitle: "عملت إيه",
      mine: [
        "الـ judge والـ coach agent: Gemini بيحكم على الأداء من فريمات الفيديو وبينادي القياسات عن طريق function calling، وبعدين بيكتب الـ feedback. وفي أول engine (v2، سبتمبر 2026) كتبت بنفسي 16 أداة قياس (سرعة، مسافة، زوايا، حركة الكورة، أحداث الـ duel) لـ 9 تمارين.",
        "الـ production API حواليه: async jobs بـ queue معمول بـ leases، و workers في 3 مستويات أولوية، و bearer auth، و idempotency keys، ولينكات فيديو موقعة، وفحص بيرفض الفيديو الغلط قبل ما يوصل للـ GPU.",
        "الاعتمادية والتكلفة: timeouts و retries على كل model call، وأوزان موديلات متثبتة، و regression set من 11 فيديو، وتتبع tokens وتكلفة كل call، و nightly batch بدل GPU شغال طول الشهر.",
        "نزلت كل version على RunPod بـ Docker و CUDA.",
      ],
      teamNote: "الـ perception core في الـ production وطبقة الـ sensors بتاعته (الـ pose والـ detection والقياسات اللي الـ judge بيستخدمها دلوقتي) عملهم زميلي عبدالرحمن. أنا بوصلهم وبعمل كل اللي فوق.",
      pipeline: {
        steps: [
          { t: "فيديو موبايل", s: "الأكاديمية بترفعه", who: "" },
          { t: "فحص الفيديو", s: "الحجم، المدة، الـ fps", who: "me" },
          { t: "Perception + sensors", s: "pose و detection والقياسات", who: "team" },
          { t: "Gemini judge + coach", s: "LangGraph agent", who: "me" },
          { t: "التقرير", s: "للاعب وللمدرب", who: "me" },
        ],
        mineLabel: "عملته أنا",
        teamLabel: "عمله زميلي",
      },
      chartTitle: "تحسينات اتقاست في الـ judge والـ coach",
      before: "قبل",
      after: "بعد",
      imgDrill: "غلاف تمرين T-test من Scoutriq",
      imgAnalysis: "فريم من تحليل تمرين T-test، واللاعب والأقماع متحددين",
    },
    listTitle: "مشاريع تانية",
    problem: "المشكلة",
    built: "عملت إيه",
    result: "النتيجة",
    code: "الكود",
    live: "التطبيق شغال",
    renthubChart: {
      title: "الوقت اللي بيخدم فيه 10 مستخدمين مع بعض",
      sync: "متتالي",
      async: "Async",
      note: "Load test بـ LLM latency متمثلة وداتابيز حقيقية. الـ intent detection وصل 80.9% accuracy على 110 سؤال اختبار.",
    },
  },
  record: {
    title: "الإنجازات",
    lead: "هاكاثونات ومسابقات ستارت أب، الأحدث الأول.",
    noPhoto: "الصورة جاية",
  },
  path: { title: "المسار" },
  contact: {
    title: "يلا نتكلم",
    lead: "بدور على وظيفة AI engineer في القاهرة أو remote. أسرع طريقة توصلّي بيها هي الإيميل.",
    cv: "حمّل الـ CV (PDF)",
  },
  footer: "معمول بـ Next.js. المحتوى كله في ملف واحد، والمساعد بيقرا منه برضه.",
};

export const dictionaries: Record<Locale, Dict> = { en, ar };
export const getDict = (l: Locale) => dictionaries[l];
