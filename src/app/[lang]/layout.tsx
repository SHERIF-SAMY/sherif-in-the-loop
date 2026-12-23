import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Alexandria } from "next/font/google";
import { hasLocale, locales } from "@/content/site";
import { getDict } from "@/content/ui";
import "../globals.css";

// One family for both scripts, so Arabic and English carry the same weight.
const alexandria = Alexandria({ subsets: ["latin", "arabic"], variable: "--font-alexandria", display: "swap" });

export const viewport: Viewport = { themeColor: "#2346e8" };

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = getDict(lang);
  return {
    title: d.meta.title,
    description: d.meta.description,
    alternates: { languages: { en: "/en", ar: "/ar" } },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <html lang={lang} dir={getDict(lang).dir} className={alexandria.variable}>
      <body>{children}</body>
    </html>
  );
}
