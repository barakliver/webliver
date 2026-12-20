import Link from "next/link";
import { Ltr, PageTitle } from "@/components/ui";
import { daysUntil, events, heDate } from "@/lib/data";

export const dynamic = "force-dynamic";

export default function Events() {
  const list = [...events].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageTitle kicker={`${list.length} אירועים פעילים`} title="אירועים" />
      <div className="px-6">
        {list.map((e) => {
          const done = e.tasks.filter((t) => t.done).length;
          return (
            <Link key={e.id} href={`/events/${e.id}`} className="veil flex items-end justify-between border-t border-rule py-5">
              <span>
                <span className="block font-serif text-[24px] font-light">{e.names}</span>
                <span className="mt-1 block text-[13px] text-muted">{e.kind} · <Ltr>{heDate(e.date)}</Ltr> · {e.venue}</span>
                <span className="mt-1 block text-[12px] text-faint"><Ltr>{done} / {e.tasks.length}</Ltr> משימות הושלמו</span>
              </span>
              <span className="text-left">
                <Ltr className="block font-serif text-[34px] leading-none font-light">{daysUntil(e.date)}</Ltr>
                <span className="text-[11px] text-faint">ימים</span>
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
