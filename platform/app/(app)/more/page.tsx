import { signOut } from "@/app/actions";
import { PageTitle } from "@/components/ui";
import { getProfile } from "@/lib/db";

// Everything that is not daily work lives here, so the main tabs stay at four.
const rows = [
  { label: "הזמנת זוגות וצוות", note: "כניסה בקישור, כל אחד רואה רק את האירוע שלו" },
  { label: "אישורי הגעה והושבה", note: "רשימת מוזמנים ושולחנות" },
  { label: "חוזים וחתימות", note: "תבניות וחתימה מהטלפון" },
  { label: "ספקים מומלצים", note: "הרשימה שלך, משותפת לזוגות" },
  { label: "מיתוג ואתר", note: "לוגו, צבע, תמונות וטקסטים" },
];

export default async function More() {
  const profile = await getProfile();
  return (
    <>
      <PageTitle title="עוד" />
      <div className="px-6">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between border-t border-rule py-5">
            <span>
              <span className="block text-[16px] font-normal">{r.label}</span>
              <span className="mt-1 block text-[12.5px] text-faint">{r.note}</span>
            </span>
            <span className="text-[11px] tracking-[.1em] text-faint">בקרוב</span>
          </div>
        ))}
        <form action={signOut} className="border-y border-rule">
          <button className="flex w-full items-center justify-between py-5 text-[15px] text-muted">
            יציאה <span className="ltr-num text-[12px] text-faint">{profile?.email}</span>
          </button>
        </form>
      </div>
    </>
  );
}
