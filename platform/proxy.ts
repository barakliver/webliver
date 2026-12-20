import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/login", "/auth", "/contact"];

// Keeps the session fresh and sends signed-out visitors to the sign-in screen.
// The database enforces access on its own (RLS); this is only for navigation.
export async function proxy(request: NextRequest) {
  // The link in the sign-in email can land on any page with ?code=...; hand it to the confirm route.
  const q = request.nextUrl.searchParams;
  if (request.nextUrl.pathname !== "/auth/confirm" && (q.has("code") || q.has("token_hash"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/confirm";
    return NextResponse.redirect(url);
  }
  if (q.has("error_code") || q.has("error_description")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "?e=link";
    return NextResponse.redirect(url);
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const open = PUBLIC.some((p) => path === p || path.startsWith(p + "/"));
  if (!data.user && !open) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (data.user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/today";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp|ico)$).*)"] };
