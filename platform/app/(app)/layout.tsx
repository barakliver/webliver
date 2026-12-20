import { redirect } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { signOut } from "@/app/actions";
import { btnOutline } from "@/components/ui";
import { getLeads, getProfile } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  // Signed in, but nobody has given this account access yet.
  if (profile.role !== "producer") {
    return (
      <main className="veil mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-7">
        <h1 className="font-serif text-[32px] font-light">עוד אין לך גישה</h1>
        <p className="text-[14px] leading-relaxed text-muted">
          החשבון <span className="ltr-num text-ink">{profile.email}</span> קיים, אבל המפיק עדיין לא צירף אותו לאירוע.
        </p>
        <form action={signOut}><button className={btnOutline}>יציאה</button></form>
      </main>
    );
  }

  const leads = await getLeads();
  return (
    <div className="mx-auto max-w-2xl pb-28">
      {children}
      <BottomNav newLeads={leads.filter((l) => l.status === "חדש").length} />
    </div>
  );
}
