import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Ltr, PageTitle, Section, btnPrimary } from "@/components/ui";
import { getEvents, getLeads, getProfile } from "@/lib/db";
import { daysUntil, heDate } from "@/lib/util";

// The one screen to open every morning: only what needs attention now.
export default async function Today() {
  const [events, leads, profile] = await Promise.all([getEvents(), getLeads(), getProfile()]);
  const upcoming = events.filter((e) => daysUntil(e.event_date) >= 0);
  const next = upcoming[0];
  const open = upcoming
    .flatMap((e) => e.tasks.filter((t) => !t.done && t.due).map((t) => ({ ...t, due: t.due!, event: e })))
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);
  const pending = upcoming.flatMap((e) => e.vendors.filter((v) => v.status === "בהמתנה").map((v) => ({ ...v, event: e })));
  const fresh = leads.filter((l) => l.status === "חדש");
  const row = "flex items-center justify-between border-b border-line py-3.5";
  const none = (t: string) => <p className="py-3.5 text-[13.5px] text-faint">{t}</p>;

  return (
    <>
      <PageTitle kicker={`שלום ${profile?.name ?? ""}`} title="היום" />

      {next ? (
        <Link href={`/events/${next.id}`} className="veil block px-6 pb-8">
          <div className="border-t border-rule pt-4">
            <p className="text-[12px] tracking-[.16em] text-faint">האירוע הקרוב</p>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <p className="font-serif text-[26px] font-light">{next.names}</p>
                <p className="mt-1 text-[13px] text-muted"><Ltr>{heDate(next.event_date)}</Ltr>{next.venue && ` · ${next.venue}`}</p>
              </div>
              <p className="text-left">
                <Ltr className="block font-serif text-[64px] leading-none font-light">{daysUntil(next.event_date)}</Ltr>
                <span className="text-[12px] text-faint">ימים</span>
              </p>
            </div>
            <div className="gold-rule mt-5" />
          </div>
        </Link>
      ) : (
        <div className="px-6 pb-8">
          <p className="pb-5 text-[14px] text-muted">אין אירועים קרובים.</p>
          <Link href="/events/new" className={btnPrimary}>אירוע חדש</Link>
        </div>
      )}

      <Section title="משימות קרובות" meta={<Ltr>{open.length}</Ltr>}>
        {open.length === 0 && none("אין משימות פתוחות עם תאריך.")}
        {open.map((t) => (
          <Link key={t.id} href={`/events/${t.event.id}?t=tasks`} className={row}>
            <span>
              <span className="block text-[15px] font-normal">{t.title}</span>
              <span className="text-[12px] text-faint">{t.event.names}</span>
            </span>
            <Ltr className={`text-[13px] ${daysUntil(t.due) <= 3 ? "text-gold" : "text-muted"}`}>{heDate(t.due).slice(0, 5)}</Ltr>
          </Link>
        ))}
      </Section>

      <Section title="ספקים שמחכים לאישור" meta={<Ltr>{pending.length}</Ltr>}>
        {pending.length === 0 && none("כל הספקים מאושרים.")}
        {pending.map((v) => (
          <Link key={v.id} href={`/events/${v.event.id}?t=vendors`} className={row}>
            <span>
              <span className="block text-[15px] font-normal">{v.name}</span>
              <span className="text-[12px] text-faint">{v.role && `${v.role} · `}{v.event.names}</span>
            </span>
            <ChevronLeft size={16} strokeWidth={1.5} className="text-faint" />
          </Link>
        ))}
      </Section>

      <Section title="לידים חדשים" meta={<Ltr>{fresh.length}</Ltr>}>
        {fresh.length === 0 && none("אין לידים חדשים.")}
        {fresh.map((l) => (
          <Link key={l.id} href="/leads" className={row}>
            <span>
              <span className="block text-[15px] font-normal">{l.name}</span>
              <span className="text-[12px] text-faint">{l.kind}{l.wanted_when && ` · ${l.wanted_when}`}</span>
            </span>
            <ChevronLeft size={16} strokeWidth={1.5} className="text-faint" />
          </Link>
        ))}
      </Section>
    </>
  );
}
