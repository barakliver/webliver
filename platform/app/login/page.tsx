"use client";
import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Kicker, Ltr, btnPrimary } from "@/components/ui";
import { createClient } from "@/lib/supabase/browser";

// One way in for everyone: email, then a 6-digit code. No passwords, no sign-up form.
function LoginForm() {
  const router = useRouter();
  const linkFailed = useSearchParams().get("e") === "link";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(linkFailed ? "הקישור כבר לא בתוקף. בקשו קוד חדש." : "");
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const cells = useRef<(HTMLInputElement | null)[]>([]);
  const validEmail = /.+@.+\..+/.test(email);
  const full = otp.every(Boolean);

  async function send() {
    if (!validEmail || busy) return;
    setBusy(true); setMsg("");
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) return setMsg(error.status === 429 ? "נשלחו יותר מדי קודים. נסו שוב בעוד כמה דקות." : "לא הצלחנו לשלוח קוד. בדקו את הכתובת ונסו שוב.");
    setOtp(Array(6).fill("")); setSent(true);
  }

  async function verify(code = otp.join("")) {
    if (code.length !== 6 || busy) return;
    setBusy(true); setMsg("");
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code, type: "email" });
    if (error) { setBusy(false); return setMsg("הקוד שגוי או שפג תוקפו."); }
    router.replace("/today"); router.refresh();
  }

  function setDigit(i: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length > 1) {
      // pasted or auto-filled code
      const next = Array(6).fill("").map((_, k) => digits[k] ?? "");
      setOtp(next);
      cells.current[Math.min(digits.length, 6) - 1]?.focus();
      if (digits.length >= 6) verify(next.join(""));
      return;
    }
    const next = [...otp];
    next[i] = digits;
    setOtp(next);
    if (digits && i < 5) cells.current[i + 1]?.focus();
    if (next.every(Boolean)) verify(next.join(""));
  }

  return (
    <main className="veil mx-auto flex min-h-dvh max-w-md flex-col justify-center px-7 py-12">
      <Kicker>ברק ליור · הפקות אירועים</Kicker>
      <div className="gold-rule my-5 w-24" />
      <h1 className="font-serif text-[40px] leading-tight font-light tracking-[.01em]">כניסה</h1>

      {!sent ? (
        <form className="mt-8 flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label className="flex flex-col gap-2 text-[13px] text-muted">
            כתובת המייל שלך
            <input
              type="email" dir="ltr" inputMode="email" autoComplete="email" autoFocus required
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="h-12 border-b border-rule bg-transparent text-left text-[17px] font-normal text-ink outline-none transition-colors duration-500 focus:border-gold"
              placeholder="name@example.com"
            />
          </label>
          <button className={btnPrimary} disabled={!validEmail || busy}>{busy ? "שולח…" : "שלחו לי קוד"}</button>
          <p className="text-[12.5px] leading-relaxed text-faint">בלי סיסמה ובלי הרשמה. קוד חד פעמי מגיע למייל.</p>
        </form>
      ) : (
        <form className="mt-6 flex flex-col gap-7" onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <p className="text-[14px] leading-relaxed text-muted">
            שלחנו קוד בן 6 ספרות אל <Ltr className="font-normal text-ink">{email}</Ltr>
          </p>
          <div dir="ltr" className="flex justify-between gap-2">
            {otp.map((d, i) => (
              <input
                key={i} ref={(el) => { cells.current[i] = el; }}
                value={d} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} autoFocus={i === 0}
                aria-label={`ספרה ${i + 1}`}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === "Backspace" && !otp[i] && i > 0) cells.current[i - 1]?.focus(); }}
                className={`h-[60px] w-[46px] border-b bg-transparent text-center font-serif text-[26px] outline-none transition-colors duration-500 ${d ? "border-gold" : "border-rule"}`}
              />
            ))}
          </div>
          <button className={btnPrimary} disabled={!full || busy}>{busy ? "בודק…" : "אישור והמשך"}</button>
          <p className="text-center text-[13px] leading-relaxed text-muted">
            לא קיבלתם? בדקו בספאם או{" "}
            <button type="button" className="font-normal text-gold" onClick={send}>שלחו קוד חדש</button>
            {" · "}
            <button type="button" className="text-faint" onClick={() => { setSent(false); setMsg(""); }}>מייל אחר</button>
          </p>
        </form>
      )}
      <p role="alert" className="mt-5 min-h-5 text-[13px] text-gold">{msg}</p>
    </main>
  );
}

export default function Login() {
  return <Suspense><LoginForm /></Suspense>;
}
