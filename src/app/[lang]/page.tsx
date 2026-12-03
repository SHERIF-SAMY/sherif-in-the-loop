import { notFound } from "next/navigation";
import { hasLocale } from "@/content/site";
import { getDict } from "@/content/ui";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { AssistantWidget } from "@/components/AssistantWidget";
import { Work } from "@/components/Work";
import { Record } from "@/components/Record";
import { Path } from "@/components/Path";
import { Contact } from "@/components/Contact";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);
  return (
    <>
      <a className="skip" href="#main">{d.skip}</a>
      <Header d={d} lang={lang} />
      <main id="main">
        <Hero d={d} />
        <Work d={d} lang={lang} />
        <Record d={d} lang={lang} />
        <Path d={d} lang={lang} />
        <Contact d={d} />
      </main>
      <AssistantWidget a={d.assistant} lang={lang} />
    </>
  );
}
