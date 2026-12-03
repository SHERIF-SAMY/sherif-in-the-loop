import { NextResponse, type NextRequest } from "next/server";

// Send "/" to /ar for Arabic-first browsers, otherwise /en.
export function proxy(request: NextRequest) {
  const accept = request.headers.get("accept-language") ?? "";
  const first = accept.split(",")[0]?.trim().toLowerCase() ?? "";
  const lang = first.startsWith("ar") ? "ar" : "en";
  return NextResponse.redirect(new URL(`/${lang}`, request.url));
}

export const config = { matcher: ["/"] };
