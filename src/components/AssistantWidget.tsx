"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { links, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import me from "../../public/img/me.webp";

type Msg = {
  from: "user" | "agent";
  text: string;
  steps?: [string, string, string][];
  links?: { label: string; href: string }[];
  mailto?: boolean;
  pending?: boolean;
};

type AgentEvent =
  | { event: "meta"; data: { thread_id: string; request_id: string } }
  | { event: "token"; data: { t: string } }
  | { event: "step"; data: { tool: string; arg: string; ms: number } }
  | { event: "links"; data: { items: { topic: string; label: string; url: string }[] } }
  | { event: "done"; data: { ms: number } }
  | { event: "error"; data: { code: string; message: string } };

// Reads a text/event-stream body and yields one parsed event per block.
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AgentEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let cut: number;
    while ((cut = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      let event = "message";
      let data = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (data) yield { event, data: JSON.parse(data) } as AgentEvent;
    }
  }
}

// "https://github.com/SHERIF-SAMY/x" -> "github.com/SHERIF-SAMY/x"; "mailto:a@b" -> "a@b"
function shortUrl(href: string): string {
  if (href.startsWith("mailto:")) return href.slice(7);
  try {
    const u = new URL(href);
    return (u.host + u.pathname).replace(/^www\./, "").replace(/\/$/, "");
  } catch {
    return href;
  }
}

// Chat popup for the assistant. Questions stream from the Python agent
// service at /api/agent (see agent/main.py for the event contract).
export function AssistantWidget({ a, lang }: { a: Dict["assistant"]; lang: Locale }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const threadRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { from: "agent", text: a.greeting },
    { from: "user", text: a.sample.q },
    { from: "agent", text: a.sample.a, steps: a.sample.steps, links: [{ label: a.sample.link, href: "https://github.com/SHERIF-SAMY/Graduation_Project_FCI" }] },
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

  useEffect(() => () => abortRef.current?.abort(), []);

  // Updates the last message (the agent reply being streamed).
  const patchLast = (fn: (m: Msg) => Msg) => setMsgs((list) => [...list.slice(0, -1), fn(list[list.length - 1])]);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setDraft("");
    setBusy(true);
    setMsgs((m) => [...m, { from: "user", text: q }, { from: "agent", text: "", pending: true }]);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let ok = false;
    let fallback = a.offline;
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ message: q, lang, thread_id: threadRef.current }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      for await (const ev of readEvents(res.body)) {
        if (ev.event === "meta") threadRef.current = ev.data.thread_id;
        else if (ev.event === "token") patchLast((m) => ({ ...m, text: m.text + ev.data.t, pending: false }));
        else if (ev.event === "step") {
          const { tool, arg, ms } = ev.data;
          patchLast((m) => ({ ...m, steps: [...(m.steps ?? []), [tool, arg, `${ms} ms`]] }));
        } else if (ev.event === "links") {
          const items = ev.data.items.map((x) => ({ label: x.label, href: x.url }));
          patchLast((m) => ({ ...m, links: [...(m.links ?? []), ...items] }));
        }
        else if (ev.event === "done") {
          ok = true;
          patchLast((m) => ({ ...m, pending: false }));
        }
        else if (ev.event === "error") {
          const code = ev.data.code;
          if (code === "busy") fallback = a.busy;
          else if (code === "rate_limited") fallback = a.limited;
          else if (code === "thread_full") {
            fallback = a.threadFull;
            threadRef.current = null; // the next question opens a new conversation
          }
          break;
        }
      }
    } catch {
      // network error, abort, or a non-2xx answer: fall through to the offline reply
    } finally {
      if (!ok && !ctrl.signal.aborted) patchLast(() => ({ from: "agent", text: fallback, mailto: true }));
      setBusy(false);
    }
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
            <div key={i} className={`msg msg-${m.from}`} aria-busy={m.pending || undefined}>
              {m.steps && (
                <ul className="steps" dir="ltr" aria-label="Agent trace">
                  {m.steps.map(([tool, arg, ms], j) => (
                    <li key={j}><code>{tool}</code><span className="arg">{arg}</span><span className="ms">{ms}</span></li>
                  ))}
                </ul>
              )}
              <p hidden={!m.pending && !m.text && !m.mailto}>
                {m.pending ? <span className="typing" aria-label={a.thinking}><i /><i /><i /></span> : m.text}
                {m.mailto && <> <a href={`mailto:${links.email}`} dir="ltr">{links.email}</a></>}
              </p>
              {m.links?.map((l) => (
                <a key={l.href} className="link-card" href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">
                  <span>{l.label}</span>
                  <small dir="ltr">{shortUrl(l.href)}</small>
                </a>
              ))}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="chips">
          {a.chips.map((c) => (
            <button key={c} type="button" className="chip" disabled={busy} onClick={() => ask(c)}>{c}</button>
          ))}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
          <label className="sr-only" htmlFor={`${panelId}-in`}>{a.placeholder}</label>
          <input id={`${panelId}-in`} ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={a.placeholder} autoComplete="off" />
          <button type="submit" disabled={busy || !draft.trim()}>{a.send}</button>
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
