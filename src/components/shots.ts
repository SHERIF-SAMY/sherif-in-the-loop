// The real screens and chats shown for each project.

import type { StaticImageData } from "next/image";
import type { CaseId, ChatId } from "@/content/cases";
import type { Locale } from "@/content/site";
import rentalBook from "../../public/img/chat-rental-book.webp";
import rentalDates from "../../public/img/chat-rental-dates.webp";
import rentalFind from "../../public/img/chat-rental-find.webp";
import saariDeadline from "../../public/img/chat-saari-deadline.webp";
import saariFollow from "../../public/img/chat-saari-follow.webp";
import saariTax from "../../public/img/chat-saari-tax.webp";
import siteCredit from "../../public/img/chat-site-credit.webp";
import siteNumbers from "../../public/img/chat-site-numbers.webp";
import siteTrick from "../../public/img/chat-site-trick.webp";
import rental from "../../public/img/rental-home.webp";
import saari from "../../public/img/saari-home.webp";
import scoutriq from "../../public/img/scoutriq-ttest-tracking.webp";
import siteAr from "../../public/img/site-ar.webp";
import siteEn from "../../public/img/site-en.webp";

export const screenOf = (id: CaseId, lang: Locale): StaticImageData =>
  ({ scoutriq, renthub: rental, saari, site: lang === "ar" ? siteAr : siteEn })[id];

export const chatShots: Record<ChatId, StaticImageData> = {
  "rental-find": rentalFind,
  "rental-dates": rentalDates,
  "rental-book": rentalBook,
  "saari-tax": saariTax,
  "saari-follow": saariFollow,
  "saari-deadline": saariDeadline,
  "site-credit": siteCredit,
  "site-numbers": siteNumbers,
  "site-trick": siteTrick,
};
