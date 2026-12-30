"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { links, type Locale } from "@/content/site";
import { sectionIds, type Dict, type SectionId } from "@/content/ui";
import { askAgent, shortUrl, transcribe, type Card, type ErrorCode } from "@/lib/agent";
import { canRecord, useRecorder } from "@/lib/useRecorder";
import { Avatar, type Mood } from "./Avatar";

type Turn = {
  id: number;
  q: string;
  heard: boolean; // asked by voice
  /** What he is looking up. Empty until the server says it is a question and not a greeting. */
  topic: string;
  greeting?: boolean;
  state: "thinking" | "talking" | "done";
  text: string;
  cards: Card[];
  source?: Card;
  mail?: boolean; // the answer ends with Sherif's email
};

type Props = {
  a: Dict["assistant"];
  lang: Locale;
  /** What to show as the source of an answer, by knowledge document. */
  sources: Record<string, Card>;
  /** The section the page opens on. */
  start?: SectionId;
};

/** Arabic sentences here often open with an English name, which dir="auto" would lay out left to right. */
const dirOf = (text: string) => {
  const arabic = text.match(/[\u0600-\u06FF]/g)?.length ?? 0;
  return arabic > text.length * 0.2 ? "rtl" : "ltr";
};

const wide = () => window.matchMedia("(min-width: 1180px)").matches;

/** Which page section the visitor is reading. */
function useSection(start: SectionId) {
  const [section, setSection] = useState<SectionId>(start);
  useEffect(() => {
    let frame = 0;
    const locate = () => {
      frame = 0;
      const line = Math.min(window.innerHeight, 1000) * 0.55;
      let at = start;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el?.getClientRects().length && el.getBoundingClientRect().top <= line) at = id;
      }
      setSection(at);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(locate); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("projectchange", locate);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("projectchange", locate);
    };
  }, [start]);
  return section;
}

/** The conversation. It lives above the chat panel, so closing the panel mid-answer loses nothing. */
function useConversation({ a, lang, sources }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [glad, setGlad] = useState(false); // just finished an answer
  const thread = useRef<string | null>(null);
  const work = useRef<AbortController | null>(null);
  const count = useRef(0);

  useEffect(() => () => work.current?.abort(), []);
  useEffect(() => {
    if (!glad) return;
    const t = setTimeout(() => setGlad(false), 3000);
    return () => clearTimeout(t);
  }, [glad]);

  const failure = (code: ErrorCode): string => {
    if (code === "busy") return a.busy;
    if (code === "rate_limited") return a.limited;
    if (code === "thread_full") return a.threadFull;
    return a.offline;
  };

  async function ask(question: string, heard = false) {
    const q = question.trim();
    if (!q) return;
    work.current?.abort();
    const ctrl = new AbortController();
    work.current = ctrl;
    const id = ++count.current;
    const patch = (change: (t: Turn) => Partial<Turn>) =>
      setTurns((list) => list.map((t) => (t.id === id ? { ...t, ...change(t) } : t)));
    const topic = Object.values(a.guide).find((g) => g.ask.includes(q))?.topic ?? a.typed;
    setGlad(false);
    // A question he never got to answer goes away; a half-given answer stays as it is.
    setTurns((list) => [...list.filter((t) => t.state !== "thinking").map((t) => ({ ...t, state: "done" as const })), { id, q, heard, topic: "", state: "thinking", text: "", cards: [] }]);
    let spoke = 0;
    for await (const ev of askAgent(q, lang, thread.current, ctrl.signal)) {
      if (ev.event === "meta") {
        thread.current = ev.data.thread_id;
        patch(() => (ev.data.small_talk ? { greeting: true } : { topic }));
      } else if (ev.event === "token") {
        spoke ||= performance.now();
        patch((t) => ({ state: "talking", text: t.text + ev.data.t }));
      } else if (ev.event === "links") {
        patch((t) => ({ cards: [...t.cards, ...ev.data.items.filter((x) => !t.cards.some((c) => c.url === x.url))] }));
      } else if (ev.event === "done") {
        // A short answer can arrive in one go; let him be seen saying it.
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, 900 - (performance.now() - spoke))));
        if (ctrl.signal.aborted) return;
        const source = ev.data.cited ? sources[ev.data.cited] : undefined;
        patch((t) => ({ state: "done", source: source && !t.cards.some((c) => c.url === source.url) ? source : undefined }));
        setGlad(true);
      } else if (ev.event === "error") {
        if (ev.data.code === "thread_full") thread.current = null; // the next question opens a new conversation
        patch(() => ({ state: "done", text: failure(ev.data.code), cards: [], mail: true }));
      }
    }
  }

  return { turns, glad, ask };
}

/** Sherif's double: follows the page at the side, suggests questions, and opens into a chat. */
export function Assistant(props: Props) {
  const { a, lang } = props;
  const section = useSection(props.start ?? "top");
  const talk = useConversation(props);
  const [open, setOpen] = useState(false);
  const [returning, setReturning] = useState(false); // the chat was closed, so focus goes back to the avatar

  const openWith = (q: string | null) => {
    setOpen(true);
    if (q) void talk.ask(q);
  };
  const close = useCallback(() => {
    setReturning(true);
    setOpen(false);
  }, []);

  return (
    <div className="dock-layer">
      <div className="lane">
        <aside className="dock" aria-label={a.label} data-section={section}>
          {open ? (
            <Chat a={a} lang={lang} section={section} talk={talk} onClose={close} />
          ) : (
            <Greeter a={a} lang={lang} section={section} returning={returning} onOpen={openWith} />
          )}
        </aside>
      </div>
    </div>
  );
}

function Greeter({ a, lang, section, returning, onOpen }: {
  a: Dict["assistant"];
  lang: Locale;
  section: SectionId;
  returning: boolean;
  onOpen: (q: string | null) => void;
}) {
  // In every new section he gestures, then settles. On small screens the bubble also
  // leaves after a while, so it doesn't cover the page.
  const [settled, setSettled] = useState<SectionId | null>(null);
  const [quiet, setQuiet] = useState<SectionId | null>(null);
  const avatar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const settle = setTimeout(() => setSettled(section), 3600);
    const hush = setTimeout(() => setQuiet(section), 7000);
    return () => { clearTimeout(settle); clearTimeout(hush); };
  }, [section]);
  useEffect(() => {
    if (returning) avatar.current?.focus({ preventScroll: true });
  }, [returning]);

  const gesture: Mood = section === "top" || section === "contact" ? "wave" : "point";
  const g = a.guide[section];
  return (
    <>
      <div className="bubble" data-quiet={quiet === section || undefined}>
        <p>{g.line}</p>
        {g.ask.map((q) => <button key={q} type="button" className="chip" onClick={() => onOpen(q)}>{q}</button>)}
      </div>
      <button type="button" className="double" ref={avatar} onClick={() => onOpen(null)} aria-label={a.open}>
        <span className="double-base" />
        <span className="double-body"><Avatar mood={settled === section ? "idle" : gesture} flip={lang === "ar"} /></span>
      </button>
    </>
  );
}

function Chat({ a, lang, section, talk, onClose }: {
  a: Dict["assistant"];
  lang: Locale;
  section: SectionId;
  talk: ReturnType<typeof useConversation>;
  onClose: () => void;
}) {
  const { turns, glad } = talk;
  const [draft, setDraft] = useState("");
  const [writing, setWriting] = useState(false); // turning a recording into text
  const [notice, setNotice] = useState<string | null>(null); // microphone or recording problem
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const hearing = useRef<AbortController | null>(null);
  const inputId = useId();
  const g = a.guide[section];
  const last = turns.at(-1);
  const busy = writing || (!!last && last.state !== "done");

  const ask = (q: string, heard = false) => {
    setNotice(null);
    setDraft("");
    void talk.ask(q, heard);
  };

  const recorder = useRecorder(
    async (audio) => {
      setWriting(true);
      const ctrl = new AbortController();
      hearing.current = ctrl;
      const res = await transcribe(audio, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setWriting(false);
      if ("text" in res) ask(res.text, true);
      else setNotice(res.error === "no_speech" ? a.voice.unclear : res.error === "rate_limited" ? `${a.limited} ${links.email}` : a.voice.failed);
    },
    () => setNotice(a.voice.denied),
  );
  const listening = recorder.state === "on";

  // The cursor goes to the box, but not on phones: the keyboard would cover the page.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
    return () => hearing.current?.abort();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Keep the newest question in view, with its answer growing under it.
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const newest = el.querySelector<HTMLElement>(".turn:last-of-type");
    el.scrollTop = notice || listening || writing || !newest ? el.scrollHeight : newest.offsetTop;
  }, [turns, notice, listening, writing]);

  const mood: Mood = listening ? "listen" : writing || last?.state === "thinking" ? "think" : last?.state === "talking" ? "talk" : glad ? "happy" : "idle";
  const left = g.ask.filter((q) => !turns.some((t) => t.q === q));
  const next = busy || listening || notice ? [] : turns.length ? left.slice(0, 1) : left;

  const follow = (url: string) => { if (url.startsWith("#") && !wide()) onClose(); };
  const card = (c: Card, note: string) => {
    const away = /^https?:/.test(c.url);
    return (
      <a key={c.url} className="card" href={c.url} onClick={() => follow(c.url)} {...(away && { target: "_blank", rel: "noreferrer" })}>
        {c.label}
        <span dir="auto">{note}</span>
      </a>
    );
  };

  return (
    <div className="chat" role="dialog" aria-label={a.label}>
      <div className="sheet">
        <div className="peek"><Avatar mood={mood} flip={lang === "ar"} /></div>
        <button type="button" className="sheet-close" onClick={onClose} aria-label={a.close}><Cross /></button>
        <div className="log" ref={log} tabIndex={0} role="log" aria-label={a.label}>
          {!turns.length && !listening && !writing && !notice && <p className="say">{a.hello}</p>}
          {turns.map((t) => (
            <div key={t.id} className="turn">
              <p className="asked"><span dir={dirOf(t.q)}>{t.q}</span></p>
              {t.heard && <p className="heard">{a.voice.heard}</p>}
              {t.state === "thinking" && <Hops note={t.greeting ? a.replying : t.topic && a.searching.replace("{topic}", t.topic)} />}
              {t.text && (
                <p className="say" dir={dirOf(t.text)}>
                  {t.text}
                  {t.mail && <> <a href={`mailto:${links.email}`} dir="ltr">{links.email}</a></>}
                </p>
              )}
              {t.cards.map((c) => card(c, shortUrl(c.url)))}
              {t.source && card(t.source, a.source)}
            </div>
          ))}
          {writing && <Hops note={a.voice.writing} />}
          {listening && <p className="say">{a.voice.listening}</p>}
          {notice && <p className="say">{notice}</p>}
          {next.map((q) => <button key={q} type="button" className="chip chip-lime" onClick={() => ask(q)}>{q}</button>)}
        </div>
        {listening ? (
          <div className="composer">
            <button type="button" className="square square-mist" onClick={recorder.cancel} aria-label={a.voice.cancel}><Cross /></button>
            <div className="recording" role="timer">
              <span className="hops hops-ink" aria-hidden="true"><i /><i /><i /></span>
              <span dir="ltr">{Math.floor(recorder.seconds / 60)}:{String(recorder.seconds % 60).padStart(2, "0")}</span>
            </div>
            <button type="button" className="square" onClick={recorder.finish} aria-label={a.voice.send}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 20V5M5 11.5L12 4.5l7 7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
        ) : (
          <form className="composer" onSubmit={(e) => { e.preventDefault(); if (!busy) ask(draft); }}>
            <label htmlFor={inputId} className="sr-only">{a.placeholder}</label>
            <input id={inputId} ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={a.placeholder} autoComplete="off" maxLength={1000} dir="auto" enterKeyHint="send" />
            {draft.trim() || !canRecord() ? (
              <button type="submit" className="send" disabled={busy}>{a.send}</button>
            ) : (
              <button type="button" className="square" onClick={() => { setNotice(null); void recorder.start(); }} disabled={busy || recorder.state === "asking"} aria-label={a.voice.start}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <rect x="8.5" y="2" width="7" height="12.5" rx="3.5" fill="#fff" />
                  <path d="M4.5 11.5a7.5 7.5 0 0 0 15 0M12 19v3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

function Hops({ note }: { note: string }) {
  return (
    <div className="hopping" role="status">
      <span className="hops" aria-hidden="true"><i /><i /><i /></span>
      <span>{note}</span>
    </div>
  );
}

function Cross() {
  return <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>;
}
