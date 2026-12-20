import Link from "next/link";
import { Ltr, PageTitle, btnOutline } from "@/components/ui";
import { getEvents } from "@/lib/db";
import { daysUntil, heDate } from "@/lib/util";

export default async function Events() {
  const list = await getEvents();
  return (
    <>
      <PageTitle kicker={`${list.length} אירועים`} title="אירועים" />
      <div className="px-6">
        {list.map((e) => {
          const done = e.tasks.filter((t) => t.done).length;
          const days = daysUntil(e.event_date);
          return (
            <Link key={e.id} href={`/events/${e.id}`} className="veil flex items-end justify-between border-t border-rule py-5">
              <span>
                <span className="block font-serif text-[24px] font-light">{e.names}</span>
                <span className="mt-1 block text-[13px] text-muted">{e.kind} · <Ltr>{heDate(e.event_date)}</Ltr>{e.venue && ` · ${e.venue}`}</span>
                <span className="mt-1 block text-[12px] text-faint"><Ltr>{done} / {e.tasks.length}</Ltr> משימות הושלמו</span>
              </span>
              <span className="text-left">
                {days >= 0 ? (
                  <>
                    <Ltr className="block font-serif text-[34px] leading-none font-light">{days}</Ltr>
                    <span className="text-[11px] text-faint">ימים</span>
                  </>
                ) : <span className="text-[12px] text-faint">הסתיים</span>}
              </span>
            </Link>
          );
        })}
        <div className="border-t border-rule pt-6">
          <Link href="/events/new" className={btnOutline}>אירוע חדש</Link>
        </div>
      </div>
    </>
  );
}
