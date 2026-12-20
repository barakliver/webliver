import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Ltr, PageTitle, Section } from "@/components/ui";
import { daysUntil, events, heDate, leads } from "@/lib/data";

export const dynamic = "force-dynamic"; // the countdown depends on today's date

// The one screen to open every morning: only what needs attention now.
export default function Today() {
  const next = [...events].sort((a, b) => a.date.localeCompare(b.date))[0];
  const open = events
    .flatMap((e) => e.tasks.filter((t) => !t.done).map((t) => ({ ...t, event: e })))
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);
  const pending = events.flatMap((e) => e.vendors.filter((v) => v.status === "בהמתנה").map((v) => ({ ...v, event: e })));
  const fresh = leads.filter((l) => l.status === "חדש");

  return (
    <>
      <PageTitle kicker="שלום ברק" title="היום" />

      <Link href={`/events/${next.id}`} className="veil block px-6 pb-8">
        <div className="border-t border-rule pt-4">
          <p className="text-[12px] tracking-[.16em] text-faint">האירוע הקרוב</p>
          <div className="mt-2 flex items-end justify-between">
            <div>
              <p className="font-serif text-[26px] font-light">{next.names}</p>
              <p className="mt-1 text-[13px] text-muted"><Ltr>{heDate(next.date)}</Ltr> · {next.venue}</p>
            </div>
            <p className="text-left">
              <Ltr className="block font-serif text-[64px] leading-none font-light">{daysUntil(next.date)}</Ltr>
              <span className="text-[12px] text-faint">ימים</span>
            </p>
          </div>
          <div className="gold-rule mt-5" />
        </div>
      </Link>

      <Section title="משימות קרובות" meta={<Ltr>{open.length}</Ltr>}>
        {open.map((t) => (
          <Link key={t.event.id + t.id} href={`/events/${t.event.id}?t=tasks`} className="flex items-center justify-between border-b border-line py-3.5">
            <span>
              <span className="block text-[15px] font-normal">{t.title}</span>
              <span className="text-[12px] text-faint">{t.event.names}</span>
            </span>
            <Ltr className={`text-[13px] ${daysUntil(t.due) <= 3 ? "text-gold" : "text-muted"}`}>{heDate(t.due).slice(0, 5)}</Ltr>
          </Link>
        ))}
      </Section>

      <Section title="ספקים שמחכים לאישור" meta={<Ltr>{pending.length}</Ltr>}>
        {pending.map((v) => (
          <Link key={v.event.id + v.name} href={`/events/${v.event.id}?t=vendors`} className="flex items-center justify-between border-b border-line py-3.5">
            <span>
              <span className="block text-[15px] font-normal">{v.name}</span>
              <span className="text-[12px] text-faint">{v.role} · {v.event.names}</span>
            </span>
            <ChevronLeft size={16} strokeWidth={1.5} className="text-faint" />
          </Link>
        ))}
      </Section>

      <Section title="לידים חדשים" meta={<Ltr>{fresh.length}</Ltr>}>
        {fresh.map((l) => (
          <Link key={l.id} href="/leads" className="flex items-center justify-between border-b border-line py-3.5">
            <span>
              <span className="block text-[15px] font-normal">{l.name}</span>
              <span className="text-[12px] text-faint">{l.kind} · {l.when}</span>
            </span>
            <ChevronLeft size={16} strokeWidth={1.5} className="text-faint" />
          </Link>
        ))}
      </Section>
    </>
  );
}
