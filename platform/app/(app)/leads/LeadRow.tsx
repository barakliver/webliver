"use client";
import { useTransition } from "react";
import { setLeadStatus } from "@/app/actions";
import { Ltr } from "@/components/ui";
import type { Lead } from "@/lib/db";
import { heDate } from "@/lib/util";

const STATUSES = ["חדש", "נקבעה פגישה", "נסגר", "לא רלוונטי"];

export function LeadRow({ lead: l }: { lead: Lead }) {
  const [pending, start] = useTransition();
  return (
    <div className={`veil border-t border-rule py-5 ${pending ? "opacity-50" : ""}`}>
      <div className="flex items-baseline justify-between">
        <span className="text-[16px] font-normal">{l.name}</span>
        <select
          aria-label={`סטטוס של ${l.name}`} value={l.status}
          onChange={(e) => { const v = e.target.value; start(async () => { await setLeadStatus(l.id, v); }); }}
          className={`bg-transparent text-[12.5px] outline-none ${l.status === "חדש" ? "text-gold" : "text-muted"}`}
        >
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        {l.kind}{l.wanted_when && ` · ${l.wanted_when}`}{l.guests ? <> · <Ltr>{l.guests}</Ltr> מוזמנים</> : null}
      </p>
      {l.note && <p className="mt-1 text-[13px] leading-relaxed text-muted">{l.note}</p>}
      <p className="mt-2 flex items-center justify-between text-[12.5px]">
        <a href={`tel:${l.phone}`} className="ltr-num text-ink underline underline-offset-4">{l.phone}</a>
        <span className="text-faint">התקבל <Ltr>{heDate(l.created_at).slice(0, 5)}</Ltr></span>
      </p>
    </div>
  );
}
