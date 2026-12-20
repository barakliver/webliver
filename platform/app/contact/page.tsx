"use client";
import { useActionState } from "react";
import { submitLead } from "@/app/actions";
import { inputCls } from "@/components/forms";
import { Kicker, btnPrimary } from "@/components/ui";

// Public page: anyone can leave details. It only adds a lead; it can read nothing.
export default function Contact() {
  const [state, action, pending] = useActionState(submitLead, null);
  const label = "flex flex-col gap-1 text-[12.5px] text-faint";
  return (
    <main className="veil mx-auto flex min-h-dvh max-w-md flex-col justify-center px-7 py-12">
      <Kicker>ברק ליור · הפקות אירועים</Kicker>
      <div className="gold-rule my-5 w-24" />
      {state?.ok ? (
        <>
          <h1 className="font-serif text-[36px] leading-tight font-light">תודה, קיבלנו</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">נחזור אליכם בהקדם.</p>
        </>
      ) : (
        <>
          <h1 className="font-serif text-[36px] leading-tight font-light">בואו נתכנן את האירוע</h1>
          <form action={action} className="mt-8 flex flex-col gap-5">
            <label className={label}>שם מלא<input name="name" required autoComplete="name" className={inputCls} /></label>
            <label className={label}>טלפון<input name="phone" type="tel" required autoComplete="tel" dir="ltr" className={`${inputCls} text-left`} /></label>
            <div className="flex gap-4">
              <label className={`${label} flex-1`}>סוג האירוע
                <select name="kind" className={inputCls} defaultValue="חתונה">
                  {["חתונה", "אירוע חברה", "בר/בת מצווה", "אחר"].map((k) => <option key={k}>{k}</option>)}
                </select>
              </label>
              <label className={`${label} flex-1`}>כמה מוזמנים<input name="guests" inputMode="numeric" dir="ltr" className={`${inputCls} text-left`} /></label>
            </div>
            <label className={label}>מתי בערך<input name="wanted_when" placeholder="למשל: קיץ 2027" className={inputCls} /></label>
            <label className={label}>משהו שחשוב שנדע<input name="note" maxLength={1000} className={inputCls} /></label>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            {state && !state.ok && <p role="alert" className="text-[13px] text-gold">{state.error}</p>}
            <button className={btnPrimary} disabled={pending}>{pending ? "שולח…" : "שליחה"}</button>
          </form>
        </>
      )}
    </main>
  );
}
