// Client for the Python agent service (see agent/main.py for the event contract).

import type { Locale } from "@/content/site";

export type Card = { label: string; url: string };
export type ErrorCode = "busy" | "rate_limited" | "thread_full" | "timeout" | "internal" | "no_speech" | "offline";

export type AgentEvent =
  | { event: "meta"; data: { thread_id: string; small_talk?: boolean } }
  | { event: "token"; data: { t: string } }
  | { event: "step"; data: { tool: string; arg: string; ms: number } }
  | { event: "links"; data: { items: Card[] } }
  | { event: "done"; data: { ms: number; cited?: string } }
  | { event: "error"; data: { code: ErrorCode } };

/** Reads a text/event-stream body and yields one parsed event per block. */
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

/** Asks one question. Always ends with a `done` or an `error` event unless aborted. */
export async function* askAgent(message: string, lang: Locale, threadId: string | null, signal: AbortSignal): AsyncGenerator<AgentEvent> {
  try {
    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify({ message, lang, thread_id: threadId }),
      signal,
    });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    for await (const ev of readEvents(res.body)) {
      yield ev;
      if (ev.event === "done" || ev.event === "error") return;
    }
    throw new Error("stream ended early");
  } catch {
    if (!signal.aborted) yield { event: "error", data: { code: "offline" } };
  }
}

/** Turns a recording into text. */
export async function transcribe(audio: Blob, signal: AbortSignal): Promise<{ text: string } | { error: ErrorCode }> {
  try {
    const res = await fetch("/api/agent/transcribe", { method: "POST", headers: { "Content-Type": audio.type }, body: audio, signal });
    const data = (await res.json()) as { text?: string; code?: ErrorCode };
    return data.text ? { text: data.text } : { error: data.code ?? "internal" };
  } catch {
    return { error: "offline" };
  }
}

/** "https://github.com/SHERIF-SAMY/x" -> "github.com/SHERIF-SAMY/x"; "mailto:a@b" -> "a@b" */
export function shortUrl(href: string): string {
  if (href.startsWith("mailto:")) return href.slice(7);
  try {
    const u = new URL(href);
    return (u.host + u.pathname).replace(/^www\./, "").replace(/\/$/, "");
  } catch {
    return href;
  }
}
