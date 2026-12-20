import { BottomNav } from "@/components/BottomNav";
import { leads } from "@/lib/data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl pb-28">
      {children}
      <BottomNav newLeads={leads.filter((l) => l.status === "חדש").length} />
    </div>
  );
}
