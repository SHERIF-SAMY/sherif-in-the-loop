import Image from "next/image";
import { links } from "@/content/site";
import type { Dict } from "@/content/ui";
import photo from "../../public/img/me-cut.webp";

export function Hero({ d }: { d: Dict }) {
  return (
    <section id="top" data-sec="top" className="cobalt">
      <div className="in hero">
        <div className="hero-text">
          <h1>{d.hero.name}</h1>
          <p>{d.hero.line}</p>
          <div className="actions">
            <a href="#scoutriq" className="btn btn-white">{d.hero.projects}</a>
            <a href={`mailto:${links.email}`} className="link">{d.hero.email}</a>
          </div>
        </div>
        <div className="hero-photo">
          <div className="photo">
            <Image src={photo} alt={d.hero.photoAlt} preload sizes="(max-width: 760px) 100vw, 520px" />
          </div>
        </div>
      </div>
    </section>
  );
}
