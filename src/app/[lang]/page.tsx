import { notFound } from "next/navigation";
import { hasLocale } from "@/content/site";
import { sourceCards } from "@/content/sources";
import { getDict } from "@/content/ui";
import { Assistant } from "@/components/Assistant";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { RentHub } from "@/components/RentHub";
import { Contact, More, Path, Wins } from "@/components/Rest";
import { Saari } from "@/components/Saari";
import { Scoutriq } from "@/components/Scoutriq";
import { ThisSite } from "@/components/ThisSite";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);
  return (
    <div className="page">
      <a className="skip" href="#main">{d.skip}</a>
      <Header d={d} lang={lang} />
      <main id="main">
        <Hero d={d} />
        <Scoutriq d={d} lang={lang} />
        <Saari d={d} lang={lang} />
        <RentHub d={d} />
        <ThisSite d={d} lang={lang} />
        <More d={d} lang={lang} />
        <Wins d={d} lang={lang} />
        <Path d={d} lang={lang} />
        <Contact d={d} />
      </main>
      <Assistant a={d.assistant} lang={lang} sources={sourceCards(lang)} />
    </div>
  );
}
