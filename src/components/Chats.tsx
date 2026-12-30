import Image from "next/image";
import type { CaseView } from "@/content/cases";
import type { Dict } from "@/content/ui";
import { chatShots } from "./shots";

/** A project's real chats, side by side. Each one opens in full. */
export function Chats({ c, t }: { c: CaseView; t: Dict["projects"] }) {
  return (
    <>
      <h3 className="shots-title">{c.chatsTitle}</h3>
      <div className="chats">
        {c.chats.map((x) => (
          <figure key={x.id}>
            <a href={chatShots[x.id].src} aria-label={`${t.enlarge}: ${x.label}`}>
              <Image src={chatShots[x.id]} alt="" sizes="(max-width: 760px) 90vw, 440px" />
            </a>
            <figcaption>{x.label}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
