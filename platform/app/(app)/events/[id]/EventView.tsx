"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { Ltr, Track, btnOutline, shekel } from "@/components/ui";
import { MIXES, barOrder, type Mix } from "@/lib/bar";
import { daysUntil, heDate, sum, type EventRec } from "@/lib/data";

const TABS = [
  ["overview", "סקירה"],
  ["tasks", "משימות"],
  ["budget", "תקציב"],
  ["vendors", "ספקים"],
  ["timeline", "לו״ז"],
  ["bar", "בר"],
] as const;
type Tab = (typeof TABS)[number][0];

// One event, one page. Everything about the event is a tab here, not a separate screen.
export function EventView({ event, initialTab }: { event: EventRec; initialTab?: string }) {
  const [tab, setTab] = useState<Tab>(TABS.some(([k]) => k === initialTab) ? (initialTab as Tab) : "overview");
  const [tasks, setTasks] = useState(event.tasks);
  const [vendors, setVendors] = useState(event.vendors);
  const [vfilter, setVfilter] = useState<"הכל" | "מאושר" | "בהמתנה">("הכל");
  const [guests, setGuests] = useState(Math.min(600, Math.max(60, Math.round(event.guests / 10) * 10)));
  const [hours, setHours] = useState(5);
  const [drinkers, setDrinkers] = useState(75);
  const [mix, setMix] = useState<Mix>("מגוון");

  const bar = useMemo(() => barOrder(guests, hours, drinkers, mix), [guests, hours, drinkers, mix]);
  const total = sum(event.budget.map((b) => b.total));
  const paid = sum(event.budget.map((b) => b.paid));
  const done = tasks.filter((t) => t.done).length;
  const pending = vendors.filter((v) => v.status === "בהמתנה").length;

  const row = "flex w-full items-center justify-between border-b border-line py-4 text-right";

  return (
    <>
      <header className="veil px-6 pt-8">
        <Link href="/events" className="flex items-center gap-1 text-[12.5px] text-faint">
          <ChevronRight size={15} strokeWidth={1.5} /> כל האירועים
        </Link>
        <h1 className="mt-4 font-serif text-[36px] leading-tight font-light tracking-[.01em]">{event.names}</h1>
        <p className="mt-1 text-[13.5px] text-muted">
          {event.kind} · <Ltr>{heDate(event.date)}</Ltr> · {event.venue}
        </p>
      </header>

      <div role="tablist" aria-label="חלקי האירוע" className="sticky top-0 z-10 mt-5 flex gap-5 overflow-x-auto border-b border-rule bg-ivory/95 px-6 backdrop-blur [scrollbar-width:none]">
        {TABS.map(([k, label]) => (
          <button
            key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px shrink-0 border-b py-3.5 text-[14px] tracking-[.04em] transition-colors duration-500 ${tab === k ? "border-gold font-normal text-ink" : "border-transparent text-faint"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div key={tab} className="veil px-6 pt-6">
        {tab === "overview" && (
          <>
            <div className="flex items-end gap-3">
              <Ltr className="font-serif text-[96px] leading-[.85] font-light">{daysUntil(event.date)}</Ltr>
              <span className="pb-1 text-[14px] text-muted">ימים לאירוע</span>
            </div>
            <div className="gold-rule mt-6 mb-2" />
            {[
              { k: "tasks" as Tab, label: "משימות", value: <Ltr>{done} / {tasks.length}</Ltr>, note: "הושלמו" },
              { k: "budget" as Tab, label: "תקציב", value: <Ltr>{shekel(total)}</Ltr>, note: <>שולם <Ltr>{shekel(paid)}</Ltr></> },
              { k: "vendors" as Tab, label: "ספקים", value: <Ltr>{vendors.length}</Ltr>, note: pending ? <><Ltr>{pending}</Ltr> בהמתנה</> : "כולם מאושרים" },
              { k: "bar" as Tab, label: "בר ואלכוהול", value: <Ltr>{bar.bottles}</Ltr>, note: "בקבוקים" },
            ].map((r) => (
              <button key={r.k} className={row} onClick={() => setTab(r.k)}>
                <span className="text-[15px] font-normal">{r.label}</span>
                <span className="text-left">
                  <span className="block font-serif text-[22px] font-light">{r.value}</span>
                  <span className="text-[11.5px] text-faint">{r.note}</span>
                </span>
              </button>
            ))}
            <div className="flex items-center justify-between py-4">
              <span className="text-[15px] font-normal">אישורי הגעה</span>
              <span className="text-left">
                <Ltr className="block font-serif text-[22px] font-light">{event.rsvp} / {event.guests}</Ltr>
                <span className="text-[11.5px] text-faint">מסך אישורים והושבה בשלב הבא</span>
              </span>
            </div>
          </>
        )}

        {tab === "tasks" && (
          <>
            <p className="pb-3 text-[13px] text-muted"><Ltr>{done} / {tasks.length}</Ltr> הושלמו</p>
            <Track value={tasks.length ? done / tasks.length : 0} />
            {[...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due)).map((t) => (
              <button
                key={t.id} className={row} aria-pressed={t.done}
                onClick={() => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              >
                <span className="flex items-center gap-3">
                  <span className={`flex size-6 items-center justify-center rounded-full border transition-colors duration-500 ${t.done ? "border-gold bg-gold text-ivory" : "border-rule"}`}>
                    {t.done && <Check size={14} strokeWidth={1.6} />}
                  </span>
                  <span className={`text-[15px] ${t.done ? "text-faint line-through" : "font-normal"}`}>{t.title}</span>
                </span>
                <Ltr className="text-[12.5px] text-faint">{heDate(t.due).slice(0, 5)}</Ltr>
              </button>
            ))}
          </>
        )}

        {tab === "budget" && (
          <>
            <div className="flex gap-8 border-b border-rule pb-5">
              <div>
                <p className="text-[12px] tracking-[.14em] text-faint">שולם</p>
                <Ltr className="font-serif text-[30px] font-light">{shekel(paid)}</Ltr>
              </div>
              <div>
                <p className="text-[12px] tracking-[.14em] text-faint">נותר</p>
                <Ltr className="font-serif text-[30px] font-light text-gold">{shekel(total - paid)}</Ltr>
              </div>
            </div>
            {event.budget.map((b) => (
              <div key={b.name} className="border-b border-line py-4">
                <div className="flex items-baseline justify-between pb-2.5">
                  <span className="text-[15px] font-normal">{b.name}</span>
                  <Ltr className="font-serif text-[17px]">{shekel(b.total)}</Ltr>
                </div>
                <Track value={b.paid / b.total} gold={b.paid < b.total} />
                <p className="pt-2 text-[11.5px] text-faint">
                  {b.paid >= b.total ? "שולם במלואו" : <>שולם <Ltr>{shekel(b.paid)}</Ltr> · נותר <Ltr>{shekel(b.total - b.paid)}</Ltr></>}
                </p>
              </div>
            ))}
          </>
        )}

        {tab === "vendors" && (
          <>
            <div className="flex gap-5 pb-2">
              {(["הכל", "מאושר", "בהמתנה"] as const).map((f) => (
                <button key={f} aria-pressed={vfilter === f} onClick={() => setVfilter(f)}
                  className={`border-b pb-1 text-[13px] transition-colors duration-500 ${vfilter === f ? "border-gold text-ink" : "border-transparent text-faint"}`}>
                  {f}
                </button>
              ))}
            </div>
            {vendors.filter((v) => vfilter === "הכל" || v.status === vfilter).map((v) => (
              <div key={v.name} className="flex items-center justify-between border-b border-line py-4">
                <span>
                  <span className="block text-[15px] font-normal">{v.name}</span>
                  <span className="text-[12px] text-faint">{v.role} · <Ltr>{v.time}</Ltr></span>
                </span>
                <button
                  onClick={() => setVendors(vendors.map((x) => (x.name === v.name ? { ...x, status: x.status === "מאושר" ? "בהמתנה" : "מאושר" } : x)))}
                  className={`px-2 py-2 text-[12.5px] tracking-[.04em] ${v.status === "מאושר" ? "text-ink" : "text-gold"}`}
                  aria-label={`${v.name}: ${v.status}. לחיצה משנה`}
                >
                  {v.status}
                </button>
              </div>
            ))}
          </>
        )}

        {tab === "timeline" && (
          event.timeline.length ? (
            <>
              {event.timeline.map((r) => (
                <div key={r.time} className="flex gap-5 border-b border-line py-4">
                  <Ltr className="w-12 font-serif text-[17px] text-gold">{r.time}</Ltr>
                  <span>
                    <span className="block text-[15px] font-normal">{r.title}</span>
                    <span className="text-[12px] text-faint">{r.who}</span>
                  </span>
                </div>
              ))}
              <p className="pt-4 text-[12px] text-faint">שליחת הלו״ז לצוות ולספקים בשלב הבא.</p>
            </>
          ) : (
            <p className="py-10 text-center text-[14px] text-muted">עדיין אין לו״ז לאירוע הזה.</p>
          )
        )}

        {tab === "bar" && (
          <>
            {[
              { label: "מוזמנים", v: guests, set: setGuests, min: 60, max: 600, step: 10, unit: "" },
              { label: "שעות אירוע", v: hours, set: setHours, min: 3, max: 9, step: 1, unit: "" },
              { label: "אחוז שותים", v: drinkers, set: setDrinkers, min: 30, max: 100, step: 5, unit: "%" },
            ].map((s) => (
              <label key={s.label} className="block pb-5">
                <span className="flex items-baseline justify-between pb-2">
                  <span className="text-[13.5px] text-muted">{s.label}</span>
                  <Ltr className="font-serif text-[20px]">{s.v}{s.unit}</Ltr>
                </span>
                <input type="range" min={s.min} max={s.max} step={s.step} value={s.v} onChange={(e) => s.set(Number(e.target.value))} />
              </label>
            ))}
            <div className="flex border-y border-rule">
              {MIXES.map((m) => (
                <button key={m} aria-pressed={mix === m} onClick={() => setMix(m)}
                  className={`flex-1 py-3.5 text-[13px] transition-colors duration-500 ${mix === m ? "bg-ink text-ivory" : "text-muted"}`}>
                  {m}
                </button>
              ))}
            </div>
            <div className="-mx-6 mt-6 bg-dark px-6 py-7 text-ivory">
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="opacity-60">סה״כ להזמנה</span>
                <Ltr className="text-[#D8BC8A]">{shekel(bar.cost)}</Ltr>
              </div>
              <p className="mt-3 flex items-end gap-3">
                <Ltr className="font-serif text-[62px] leading-none font-light">{bar.bottles}</Ltr>
                <span className="pb-1 text-[15px] opacity-65">בקבוקים</span>
              </p>
              <div className="gold-rule my-5" />
              {[
                ["יין", `${bar.wine} בקבוקים`],
                ["בירה", `${bar.beer} בקבוקי 330`],
                ["אלכוהול חריף", `${bar.spirits} בקבוקים`],
                ["שתייה קלה", `${bar.soft} בקבוקים`],
              ].map(([l, q]) => (
                <div key={l} className="flex justify-between py-1.5 text-[13.5px]">
                  <span className="opacity-80">{l}</span>
                  <span className="font-normal">{q}</span>
                </div>
              ))}
            </div>
            <div className="pt-5">
              <button className={btnOutline} disabled title="בשלב הבא">שליחת הזמנה לספק · בקרוב</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
