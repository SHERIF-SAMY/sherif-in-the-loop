"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CaseView, smallProjects } from "@/content/cases";
import { links, type Locale } from "@/content/site";
import type { Dict } from "@/content/ui";
import { Evaluation, type FirstRun } from "./Evaluation";
import { chatShots, screenOf } from "./shots";

type Props = {
  lang: Locale;
  t: Dict["projects"];
  cases: CaseView[];
  more: ReturnType<typeof smallProjects>;
  firstRun: FirstRun;
};

const TONE = { scoutriq: "lime", renthub: "violet", saari: "sky", site: "cobalt", more: "white" } as const;
type Pick = keyof typeof TONE;
const isPick = (v: string): v is Pick => Object.hasOwn(TONE, v);
const CODE: Partial<Record<Pick, string>> = { renthub: links.renthub, saari: links.saari, site: links.site };

/** All the projects on one screen. The strip picks one, and so does any link to #scoutriq, #renthub, #saari, #site or #more. */
export function Projects({ lang, t, cases, more, firstRun }: Props) {
  const [pick, setPick] = useState<Pick>("renthub");
  const section = useRef<HTMLElement>(null);

  const go = useCallback((id: Pick) => {
    setPick(id);
    section.current?.scrollIntoView();
  }, []);

  useEffect(() => {
    // The browser can't scroll to a project that isn't on screen, so these links are handled here.
    const fromAddress = () => {
      const id = window.location.hash.slice(1);
      if (isPick(id)) go(id);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const id = (e.target as Element).closest?.('a[href^="#"]')?.getAttribute("href")?.slice(1) ?? "";
      if (!isPick(id)) return;
      e.preventDefault();
      window.history.pushState(null, "", `#${id}`);
      go(id);
    };
    const first = requestAnimationFrame(fromAddress);
    window.addEventListener("hashchange", fromAddress);
    document.addEventListener("click", onClick);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("hashchange", fromAddress);
      document.removeEventListener("click", onClick);
    };
  }, [go]);

  // The assistant talks about the project on screen.
  useEffect(() => { window.dispatchEvent(new Event("projectchange")); }, [pick]);

  const choose = (id: Pick) => {
    setPick(id);
    window.history.replaceState(null, "", `#${id}`);
  };

  const strip = [
    ...cases.map((c) => ({ id: c.id as Pick, name: c.name, short: c.top.short })),
    { id: "more" as Pick, name: t.more.name, short: t.more.short },
  ];

  return (
    <section id="projects" ref={section} className={`projects ${TONE[pick]}`}>
      <div className="in">
        <h2 className="projects-title">{t.title}</h2>
        <ul className="strip" aria-label={t.pick}>
          {strip.map((s) => (
            <li key={s.id}>
              <button type="button" aria-pressed={pick === s.id} onClick={() => choose(s.id)}>
                {s.id === "more" ? (
                  <span className="strip-four" aria-hidden="true"><i>SQL</i><i>LoRA</i><i>CrewAI</i><i>n8n</i></span>
                ) : (
                  <Image src={screenOf(s.id, lang)} alt="" sizes="(max-width: 760px) 120px, 280px" />
                )}
                <b>{s.name}</b>
                <span>{s.short}</span>
              </button>
            </li>
          ))}
        </ul>

        {cases.map((c) => (
          <div key={c.id} id={c.id} hidden={pick !== c.id}>
            <article className="stage">
              <div className="stage-text">
                <div className="stage-head">
                  <h3>{c.name}</h3>
                  <p className="stage-line">{c.line}</p>
                  <p className="stage-who">{c.who}</p>
                  <p className="stage-top"><b dir="ltr">{c.top.value}</b><span>{c.top.label}</span></p>
                </div>
                <div className="actions stage-actions">
                  <a href={`/${lang}/work/${c.id}`} className={`btn ${c.id === "site" ? "btn-white" : "btn-ink"}`}>{t.open}</a>
                  {CODE[c.id] && <a href={CODE[c.id]} className="link">{t.code}</a>}
                </div>
              </div>
              <Scene c={c} lang={lang} t={t} />
            </article>
            <Evaluation c={c} t={t} firstRun={c.id === "site" ? firstRun : undefined} />
          </div>
        ))}

        <div id="more" hidden={pick !== "more"}>
          <article className="stage">
            <div className="stage-text">
              <div className="stage-head">
                <h3>{t.more.name}</h3>
                <p className="stage-line">{t.more.line}</p>
                <p className="stage-who">{t.more.who}</p>
              </div>
            </div>
            <ul className="four">
              {more.map((p) => (
                <li key={p.slug}>
                  <a href={p.repo}>
                    <strong>{p.title}</strong>
                    <span>{p.text}</span>
                    <em dir="ltr">{p.stack}</em>
                  </a>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}

/** The project's own screen, with a phone in front: its real chats, or Scoutriq's steps. */
function Scene({ c, lang, t }: { c: CaseView; lang: Locale; t: Dict["projects"] }) {
  const [at, setAt] = useState(0);
  return (
    <div className="scene">
      <Image className="scene-screen" src={screenOf(c.id, lang)} alt={t.alt[c.id]} sizes="(max-width: 760px) 100vw, 840px" />
      {c.chats.length ? (
        <>
          <a className="scene-phone" href={chatShots[c.chats[at].id].src} aria-label={`${t.enlarge}: ${c.chats[at].label}`}>
            {c.chats.map((x, i) => (
              <Image key={x.id} src={chatShots[x.id]} alt="" data-on={i === at || undefined} sizes="(max-width: 760px) 45vw, 360px" />
            ))}
          </a>
          <div className="scene-steps">
            <p>{c.chatsTitle}</p>
            {c.chats.map((x, i) => (
              <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{x.label}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="scene-phone scene-card">
            <p>{t.mine}</p>
            <ol>
              {t.pipeline.map((x, i) => (
                <li key={x}><i data-mine={MINE.includes(i) || undefined} aria-hidden="true" />{x}</li>
              ))}
            </ol>
          </div>
          <p className="scene-steps scene-io">{t.videoIn}</p>
        </>
      )}
    </div>
  );
}

/** Sherif's steps in the Scoutriq pipeline: video checks, judge and coach, reports. */
const MINE = [1, 3, 4];
