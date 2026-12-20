"use client";
import { useRef, useState, useTransition } from "react";

type Result = { ok: true } | { ok: false; error: string };
export type Field = { name: string; label: string; type?: string; required?: boolean; ltr?: boolean; inputMode?: "numeric" | "tel" | "text"; half?: boolean };

export const inputCls =
  "h-11 w-full border-b border-rule bg-transparent text-[15px] font-normal text-ink outline-none transition-colors duration-500 placeholder:text-faint focus:border-gold";

/** A closed "add" row that opens into a short form. Keeps lists clean until something is added. */
export function AddForm({ label, fields, action }: { label: string; fields: Field[]; action: (f: FormData) => Promise<Result> }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="w-full py-4 text-right text-[14px] text-gold">
        + {label}
      </button>
    );

  return (
    <form
      ref={form}
      className="flex flex-wrap gap-x-4 gap-y-3 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const r = await action(data);
          if (r.ok) { form.current?.reset(); setErr(""); setOpen(false); } else setErr(r.error);
        });
      }}
    >
      {fields.map((f, i) => (
        <label key={f.name} className={`flex flex-col text-[12px] text-faint ${f.half ? "w-[calc(50%-8px)]" : "w-full"}`}>
          {f.label}
          <input name={f.name} type={f.type ?? "text"} required={f.required} autoFocus={i === 0} inputMode={f.inputMode}
            dir={f.ltr ? "ltr" : undefined} className={`${inputCls} ${f.ltr ? "text-left" : ""}`} />
        </label>
      ))}
      {err && <p role="alert" className="w-full text-[13px] text-gold">{err}</p>}
      <div className="flex w-full gap-3 pt-1">
        <button disabled={pending} className="h-11 flex-1 bg-ink text-[13px] tracking-[.1em] text-ivory disabled:opacity-40">{pending ? "שומר…" : "שמירה"}</button>
        <button type="button" onClick={() => { setOpen(false); setErr(""); }} className="h-11 px-5 text-[13px] text-muted">ביטול</button>
      </div>
    </form>
  );
}
