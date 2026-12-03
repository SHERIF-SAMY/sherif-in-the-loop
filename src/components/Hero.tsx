import Image from "next/image";
import { links } from "@/content/site";
import type { Dict } from "@/content/ui";
import me from "../../public/img/me.webp";

export function Hero({ d }: { d: Dict }) {
  return (
    <section className="hero wrap" aria-labelledby="hero-name">
      <div className="hero-text">
        <p className="hero-role">{d.hero.role}</p>
        <h1 id="hero-name" className="hero-name">{d.hero.name}</h1>
        <p className="hero-line">{d.hero.line}</p>
        <div className="actions">
          <a className="btn btn-solid" href="#work">{d.hero.ctaWork}</a>
          <a className="btn" href={links.cv} download>{d.hero.ctaCv}</a>
        </div>
      </div>
      <figure className="hero-photo">
        <Image src={me} alt={d.hero.photoAlt} priority sizes="(max-width: 900px) 80vw, 420px" placeholder="blur" />
        {/* the one signature moment: a detection box locks onto the face */}
        <span className="lock" aria-hidden="true">
          <span className="lock-label" dir="ltr">{d.hero.detLabel} <b>{d.hero.detScore}</b></span>
        </span>
      </figure>
    </section>
  );
}
