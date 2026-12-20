import { createClient } from "@/lib/supabase/server";
import type { Mix } from "@/lib/bar";

export type Task = { id: string; title: string; due: string | null; done: boolean };
export type BudgetItem = { id: string; name: string; total: number; paid: number };
export type Vendor = { id: string; name: string; role: string; arrival: string; status: "מאושר" | "בהמתנה" };
export type TimelineItem = { id: string; at: string; title: string; who: string };
export type EventRec = {
  id: string; names: string; kind: string; event_date: string; venue: string; guests: number; rsvp: number;
  bar_hours: number; bar_drinkers: number; bar_mix: Mix;
  tasks: Task[]; budget_items: BudgetItem[]; vendors: Vendor[]; timeline_items: TimelineItem[];
};
export type Lead = { id: string; name: string; phone: string; kind: string; wanted_when: string; guests: number | null; note: string; status: string; created_at: string };

const EVENT = "*, tasks(id,title,due,done), budget_items(id,name,total,paid,created_at), vendors(id,name,role,arrival,status), timeline_items(id,at,title,who)";

function tidy(e: EventRec): EventRec {
  e.vendors.sort((a, b) => a.arrival.localeCompare(b.arrival));
  e.timeline_items.sort((a, b) => a.at.localeCompare(b.at));
  return e;
}

export async function getEvents(): Promise<EventRec[]> {
  const db = await createClient();
  const { data, error } = await db.from("events").select(EVENT).order("event_date").order("created_at", { referencedTable: "budget_items" });
  if (error) throw new Error(error.message);
  return (data as EventRec[]).map(tidy);
}

export async function getEvent(id: string): Promise<EventRec | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await createClient();
  const { data, error } = await db.from("events").select(EVENT).eq("id", id).order("created_at", { referencedTable: "budget_items" }).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? tidy(data as EventRec) : null;
}

export async function getLeads(): Promise<Lead[]> {
  const db = await createClient();
  const { data, error } = await db.from("leads").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data as Lead[];
}

export async function getProfile() {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data } = await db.from("profiles").select("role,name").eq("id", auth.user.id).maybeSingle();
  return { email: auth.user.email ?? "", role: (data?.role as string) ?? "guest", name: (data?.name as string) ?? "" };
}
