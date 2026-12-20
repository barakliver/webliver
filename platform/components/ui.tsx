import type { ReactNode } from "react";

/** Isolates a number or currency string so RTL never reorders it. */
export function Ltr({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`ltr-num ${className}`}>{children}</span>;
}

export const shekel = (n: number) => `₪${n.toLocaleString("en-US")}`;

export function Kicker({ children, gold = false }: { children: ReactNode; gold?: boolean }) {
  return <p className={`text-[11px] font-normal tracking-[.2em] ${gold ? "text-gold" : "text-faint"}`}>{children}</p>;
}

export function PageTitle({ kicker, title, sub }: { kicker?: string; title: ReactNode; sub?: string }) {
  return (
    <header className="veil px-6 pt-10 pb-6">
      {kicker && <Kicker>{kicker}</Kicker>}
      <h1 className="mt-2 font-serif text-[34px] leading-tight font-light tracking-[.01em]">{title}</h1>
      {sub && <p className="mt-2 text-[14px] leading-relaxed text-muted">{sub}</p>}
    </header>
  );
}

export function Section({ title, meta, children }: { title: string; meta?: ReactNode; children: ReactNode }) {
  return (
    <section className="px-6 pb-8">
      <div className="flex items-baseline justify-between border-t border-rule pt-4 pb-1">
        <h2 className="text-[12px] font-normal tracking-[.16em] text-faint">{title}</h2>
        {meta && <span className="text-[12px] text-gold">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export function Track({ value, gold = false }: { value: number; gold?: boolean }) {
  return (
    <div className="h-px w-full bg-rule">
      <div className={`h-px ${gold ? "bg-gold" : "bg-ink"}`} style={{ width: `${Math.min(100, Math.round(value * 100))}%` }} />
    </div>
  );
}

export const btnPrimary =
  "flex h-[52px] w-full items-center justify-center bg-ink text-[13px] font-normal tracking-[.14em] text-ivory transition-opacity duration-500 ease-lux active:opacity-70 disabled:opacity-30";
export const btnOutline =
  "flex h-[52px] w-full items-center justify-center border border-ink text-[13px] font-normal tracking-[.14em] text-ink transition-opacity duration-500 ease-lux active:opacity-60";
