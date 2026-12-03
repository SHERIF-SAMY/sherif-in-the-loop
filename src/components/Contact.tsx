import { links } from "@/content/site";
import type { Dict } from "@/content/ui";

export function Contact({ d }: { d: Dict }) {
  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <div className="wrap">
        <h2 id="contact-title" className="h2">{d.contact.title}</h2>
        <p className="lead">{d.contact.lead}</p>
        <a className="email" href={`mailto:${links.email}`} dir="ltr">{links.email}</a>
        <ul className="contact-links" dir="ltr">
          <li><a href={links.linkedin}>LinkedIn</a></li>
          <li><a href={links.github}>GitHub</a></li>
          <li><a href={links.huggingface}>Hugging Face</a></li>
          <li><a href={links.cv} download>{d.contact.cv}</a></li>
        </ul>
        <p className="footer-note">{d.footer}</p>
      </div>
    </section>
  );
}
