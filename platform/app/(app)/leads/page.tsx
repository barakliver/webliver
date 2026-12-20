import { Ltr, PageTitle } from "@/components/ui";
import { heDate, leads } from "@/lib/data";

export default function Leads() {
  return (
    <>
      <PageTitle kicker="פניות מהאתר" title="לידים" />
      <div className="px-6">
        {leads.map((l) => (
          <div key={l.id} className="veil flex items-center justify-between border-t border-rule py-5">
            <span>
              <span className="block text-[16px] font-normal">{l.name}</span>
              <span className="mt-1 block text-[13px] text-muted">{l.kind} · {l.when} · <Ltr>{l.guests}</Ltr> מוזמנים</span>
              <span className="mt-1 block text-[12px] text-faint">התקבל <Ltr>{heDate(l.received).slice(0, 5)}</Ltr></span>
            </span>
            <span className={`text-[12px] tracking-[.06em] ${l.status === "חדש" ? "text-gold" : "text-muted"}`}>{l.status}</span>
          </div>
        ))}
      </div>
    </>
  );
}
