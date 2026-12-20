import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Landing point for the link in the sign-in email (the 6-digit code works without it).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const db = await createClient();
  let ok = false;
  if (code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (token_hash && type) ok = !(await db.auth.verifyOtp({ token_hash, type })).error;
  return NextResponse.redirect(`${origin}${ok ? "/today" : "/login?e=link"}`);
}
