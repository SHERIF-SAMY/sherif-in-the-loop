import { caseView } from "@/content/cases";
import { links, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import { Chats } from "./Chats";
import { Evaluation } from "./Evaluation";
import { Facts } from "./parts";
import { Race } from "./Race";

// The example booking from the Rental Hub README. The user speaks first, then they take turns.
const CHAT = [
  "احجزلي الكاميرا دي",
  "من إمتى لإمتى بالظبط؟",
  "من 20 مايو لـ 23 مايو",
  "تحب توصيل ولا استلام من المالك؟",
  "توصيل",
  "Canon DSLR من 20 لـ 23 مايو، 150 جنيه في اليوم × 4 أيام = 600 جنيه. تأكيد؟",
  "أيوه",
  "تم تسجيل طلبك. رقم الطلب: 7",
];

export function RentHub({ d, lang }: { d: Dict; lang: Locale }) {
  const c = caseView("renthub", lang);
  const r = d.renthub;
  return (
    <section id="renthub" data-sec="renthub" className="violet">
      <div className="in project">
        <h1 className="title">{c.name}</h1>
        <p className="lead">{r.lead}</p>
        <Facts items={[
          { label: d.fields.what, value: r.what },
          { label: d.fields.part, value: r.part },
          { label: d.fields.built, value: r.built },
        ]} />
        <div className="booking">
          <figure aria-label={r.chatLabel}>
            <div dir="rtl" lang="ar" className="chat-shot">
              {CHAT.map((line, i) => <p key={line} className={i % 2 ? "them" : "me"}>{line}</p>)}
            </div>
            <figcaption>{r.chatCaption}</figcaption>
          </figure>
          <Race t={{ ...r, repo: links.renthub }} />
        </div>
        <ul className="points">
          {r.points.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
        <Chats c={c} t={d.projects} />
        <Evaluation c={c} t={d.projects} />
      </div>
    </section>
  );
}
