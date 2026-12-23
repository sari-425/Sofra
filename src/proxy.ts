import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { zugang } from "@/server/zugang";

export const config = { matcher: ["/admin", "/admin/:path*"] };

/** Hält die Anmeldung frisch. Ob jemand Admin ist, prüfen die Seiten und Aktionen selbst. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!zugang) return response;
  const db = createServerClient(zugang.url, zugang.key, {
    cookieOptions: { path: "/admin", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });
  await db.auth.getClaims();
  return response;
}
