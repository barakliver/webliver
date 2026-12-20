"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Kicker, Ltr, btnPrimary } from "@/components/ui";

// One way in for everyone: email, then a 6-digit code. No passwords, no sign-up form.
// Demo: the code is not checked yet. Real sending arrives with the database.
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const cells = useRef<(HTMLInputElement | null)[]>([]);
  const validEmail = /.+@.+\..+/.test(email);
  const full = otp.every(Boolean);

  function setDigit(i: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length > 1) {
      // pasted or auto-filled code
      const next = Array(6).fill("").map((_, k) => digits[k] ?? "");
      setOtp(next);
      cells.current[Math.min(digits.length, 6) - 1]?.focus();
      return;
    }
    const next = [...otp];
    next[i] = digits;
    setOtp(next);
    if (digits && i < 5) cells.current[i + 1]?.focus();
  }

  return (
    <main className="veil mx-auto flex min-h-dvh max-w-md flex-col justify-center px-7 py-12">
      <Kicker>ברק ליור · הפקות אירועים</Kicker>
      <div className="gold-rule my-5 w-24" />
      <h1 className="font-serif text-[40px] leading-tight font-light tracking-[.01em]">כניסה</h1>

      {!sent ? (
        <form className="mt-8 flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); if (validEmail) setSent(true); }}>
          <label className="flex flex-col gap-2 text-[13px] text-muted">
            כתובת המייל שלך
            <input
              type="email" dir="ltr" inputMode="email" autoComplete="email" autoFocus required
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="h-12 border-b border-rule bg-transparent text-left text-[17px] font-normal text-ink outline-none transition-colors duration-500 focus:border-gold"
              placeholder="name@example.com"
            />
          </label>
          <button className={btnPrimary} disabled={!validEmail}>שלחו לי קוד</button>
          <p className="text-[12.5px] leading-relaxed text-faint">בלי סיסמה ובלי הרשמה. קוד חד פעמי מגיע למייל.</p>
        </form>
      ) : (
        <form className="mt-6 flex flex-col gap-7" onSubmit={(e) => { e.preventDefault(); if (full) router.push("/today"); }}>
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
          <button className={btnPrimary} disabled={!full}>אישור והמשך</button>
          <p className="text-center text-[13px] leading-relaxed text-muted">
            לא קיבלתם? בדקו בספאם או{" "}
            <button type="button" className="font-normal text-gold" onClick={() => setOtp(Array(6).fill(""))}>שלחו קוד חדש</button>
          </p>
        </form>
      )}
    </main>
  );
}
