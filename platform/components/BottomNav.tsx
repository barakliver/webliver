"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/today", label: "היום" },
  { href: "/events", label: "אירועים" },
  { href: "/leads", label: "לידים" },
  { href: "/more", label: "עוד" },
];

export function BottomNav({ newLeads }: { newLeads: number }) {
  const path = usePathname();
  return (
    <nav
      aria-label="ניווט ראשי"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-ivory/95 backdrop-blur"
      style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
    >
      <ul className="mx-auto flex max-w-2xl justify-around px-4 pt-3">
        {items.map((it) => {
          const active = path === it.href || path.startsWith(it.href + "/");
          return (
            <li key={it.href}>
              <Link
                href={it.href} aria-current={active ? "page" : undefined}
                className={`relative block px-3 py-2 text-[14px] tracking-[.06em] transition-colors duration-500 ${active ? "font-normal text-ink" : "text-faint"}`}
              >
                {it.label}
                {it.href === "/leads" && newLeads > 0 && <span className="ltr-num ms-1.5 align-top text-[11px] text-gold">{newLeads}</span>}
                <span className={`absolute inset-x-3 -bottom-px h-px bg-gold transition-opacity duration-500 ${active ? "opacity-100" : "opacity-0"}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
