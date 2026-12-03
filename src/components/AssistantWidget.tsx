"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { links } from "@/content/site";
import type { Dict } from "@/content/ui";
import me from "../../public/img/me.webp";

type Msg = { from: "user" | "agent"; text: string; steps?: [string, string, string][]; link?: { label: string; href: string }; mailto?: boolean };

// UI shell for the assistant. The agent backend is wired in the next phase;
// until then every new question gets an honest "not connected yet" reply.
export function AssistantWidget({ a }: { a: Dict["assistant"] }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { from: "agent", text: a.greeting },
    { from: "user", text: a.sample.q },
    { from: "agent", text: a.sample.a, steps: a.sample.steps, link: { label: a.sample.link, href: "https://github.com/SHERIF-SAMY/Graduation_Project_FCI" } },
  ]);
  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        fabRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs, open]);

  function ask(text: string) {
    const q = text.trim();
    if (!q) return;
    setMsgs((m) => [...m, { from: "user", text: q }, { from: "agent", text: a.notLive, mailto: true }]);
    setDraft("");
  }

  return (
    <>
      <div id={panelId} className="chat" role="dialog" aria-modal="false" aria-label={a.title} hidden={!open}>
        <header className="chat-head">
          <Image src={me} alt="" width={36} height={36} className="chat-avatar" />
          <div>
            <p className="chat-title">{a.title}</p>
            <p className="chat-status">{a.status}</p>
          </div>
          <button type="button" className="chat-close" onClick={() => { setOpen(false); fabRef.current?.focus(); }} aria-label={a.close}>
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </header>
        <div className="chat-log" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`msg msg-${m.from}`}>
              {m.steps && (
                <ul className="steps" dir="ltr" aria-label="Agent trace">
                  {m.steps.map(([tool, arg, ms]) => (
                    <li key={tool}><code>{tool}</code><span className="arg">{arg}</span><span className="ms">{ms}</span></li>
                  ))}
                </ul>
              )}
              <p>
                {m.text}
                {m.mailto && <> <a href={`mailto:${links.email}`} dir="ltr">{links.email}</a></>}
              </p>
              {m.link && (
                <a className="link-card" href={m.link.href}>
                  <span>{m.link.label}</span>
                  <small dir="ltr">github.com/SHERIF-SAMY</small>
                </a>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="chips">
          {a.chips.map((c) => (
            <button key={c} type="button" className="chip" onClick={() => ask(c)}>{c}</button>
          ))}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
          <label className="sr-only" htmlFor={`${panelId}-in`}>{a.placeholder}</label>
          <input id={`${panelId}-in`} ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={a.placeholder} autoComplete="off" />
          <button type="submit" disabled={!draft.trim()}>{a.send}</button>
        </form>
      </div>

      <button
        ref={fabRef}
        type="button"
        className={`fab ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? a.close : a.open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? (
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z" />
            <path d="M8.5 8.5h7M8.5 11.5h4.5" strokeLinecap="round" />
          </svg>
        )}
        <span className="fab-dot" aria-hidden="true" />
      </button>
    </>
  );
}
