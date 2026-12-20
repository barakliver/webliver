import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageTitle } from "@/components/ui";

// Everything that is not daily work lives here, so the main tabs stay at four.
const rows = [
  { label: "צוות ועובדים", note: "הזמנה בקישור, בלי הרשמה" },
  { label: "ספקים מומלצים", note: "הרשימה שלך, משותפת לזוגות" },
  { label: "חוזים וחתימות", note: "תבניות וחתימה מהטלפון" },
  { label: "מיתוג", note: "שם, לוגו וצבע" },
  { label: "האתר ותיק העבודות", note: "תמונות וטקסטים" },
];

export default function More() {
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
        <Link href="/login" className="flex items-center justify-between border-t border-b border-rule py-5 text-[15px] text-muted">
          יציאה <ChevronLeft size={16} strokeWidth={1.5} />
        </Link>
      </div>
    </>
  );
}
