"use client";
import { useActionState } from "react";
import Link from "next/link";
import { createEvent } from "@/app/actions";
import { inputCls } from "@/components/forms";
import { PageTitle, btnPrimary } from "@/components/ui";

export default function NewEvent() {
  const [state, action, pending] = useActionState(createEvent, null);
  const label = "flex flex-col gap-1 text-[12.5px] text-faint";
  return (
    <>
      <PageTitle title="אירוע חדש" />
      <form action={action} className="flex flex-col gap-5 px-6">
        <label className={label}>שם האירוע או שמות הזוג<input name="names" required autoFocus className={inputCls} /></label>
        <div className="flex gap-4">
          <label className={`${label} flex-1`}>תאריך<input name="event_date" type="date" required className={inputCls} /></label>
          <label className={`${label} flex-1`}>סוג
            <select name="kind" className={inputCls} defaultValue="חתונה">
              {["חתונה", "אירוע חברה", "בר/בת מצווה", "אחר"].map((k) => <option key={k}>{k}</option>)}
            </select>
          </label>
        </div>
        <label className={label}>מקום<input name="venue" className={inputCls} /></label>
        <label className={label}>מספר מוזמנים משוער<input name="guests" inputMode="numeric" dir="ltr" className={`${inputCls} text-left`} /></label>
        {state && !state.ok && <p role="alert" className="text-[13px] text-gold">{state.error}</p>}
        <button className={btnPrimary} disabled={pending}>{pending ? "יוצר…" : "יצירת האירוע"}</button>
        <Link href="/events" className="py-2 text-center text-[13px] text-muted">ביטול</Link>
      </form>
    </>
  );
}
