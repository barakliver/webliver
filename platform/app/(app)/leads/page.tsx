import { PageTitle } from "@/components/ui";
import { getLeads } from "@/lib/db";
import { LeadRow } from "./LeadRow";

export default async function Leads() {
  const leads = await getLeads();
  return (
    <>
      <PageTitle kicker="פניות מטופס יצירת הקשר" title="לידים" />
      <div className="px-6">
        {leads.length === 0 && (
          <p className="border-t border-rule py-6 text-[14px] leading-relaxed text-muted">
            עדיין אין פניות. מי שממלא את הטופס בכתובת <span className="ltr-num text-ink">/contact</span> מופיע כאן.
          </p>
        )}
        {leads.map((l) => <LeadRow key={l.id} lead={l} />)}
      </div>
    </>
  );
}
