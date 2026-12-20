"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Every action runs as the signed-in user, so the database rules (RLS) decide what is allowed.
type Result = { ok: true } | { ok: false; error: string };
const fail = (m?: string): Result => ({ ok: false, error: m || "השמירה נכשלה. נסו שוב." });
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Math.max(0, Math.round(Number(s(f, k).replace(/[^\d.]/g, "")) || 0));

async function run(q: PromiseLike<{ error: { message: string } | null }>, path?: string): Promise<Result> {
  const { error } = await q;
  if (error) return fail();
  revalidatePath(path ?? "/", "layout");
  return { ok: true };
}

export async function createEvent(_: Result | null, f: FormData): Promise<Result> {
  const names = s(f, "names"), date = s(f, "event_date");
  if (!names || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("חסר שם או תאריך.");
  const db = await createClient();
  const { data, error } = await db.from("events")
    .insert({ names, kind: s(f, "kind") || "חתונה", event_date: date, venue: s(f, "venue"), guests: n(f, "guests") })
    .select("id").single();
  if (error) return fail();
  revalidatePath("/", "layout");
  redirect(`/events/${data.id}`);
}

export async function deleteEvent(id: string) {
  const db = await createClient();
  const { error } = await db.from("events").delete().eq("id", id);
  if (error) return fail();
  revalidatePath("/", "layout");
  redirect("/events");
}

export async function addTask(eventId: string, f: FormData) {
  if (!s(f, "title")) return fail("חסרה כותרת.");
  const db = await createClient();
  return run(db.from("tasks").insert({ event_id: eventId, title: s(f, "title"), due: s(f, "due") || null }));
}
export async function toggleTask(id: string, done: boolean) {
  const db = await createClient();
  return run(db.from("tasks").update({ done }).eq("id", id));
}

export async function addVendor(eventId: string, f: FormData) {
  if (!s(f, "name")) return fail("חסר שם ספק.");
  const db = await createClient();
  return run(db.from("vendors").insert({ event_id: eventId, name: s(f, "name"), role: s(f, "role"), arrival: s(f, "arrival") }));
}
export async function setVendorStatus(id: string, status: "מאושר" | "בהמתנה") {
  const db = await createClient();
  return run(db.from("vendors").update({ status }).eq("id", id));
}

export async function addBudgetItem(eventId: string, f: FormData) {
  if (!s(f, "name")) return fail("חסר שם סעיף.");
  const total = n(f, "total");
  const db = await createClient();
  return run(db.from("budget_items").insert({ event_id: eventId, name: s(f, "name"), total, paid: Math.min(n(f, "paid"), total) }));
}
export async function setPaid(id: string, paid: number) {
  const db = await createClient();
  return run(db.from("budget_items").update({ paid: Math.max(0, Math.round(paid)) }).eq("id", id));
}

export async function addTimeline(eventId: string, f: FormData) {
  if (!s(f, "title") || !/^\d{2}:\d{2}$/.test(s(f, "at"))) return fail("חסרה שעה או כותרת.");
  const db = await createClient();
  return run(db.from("timeline_items").insert({ event_id: eventId, at: s(f, "at"), title: s(f, "title"), who: s(f, "who") }));
}

export async function saveBar(id: string, v: { guests: number; bar_hours: number; bar_drinkers: number; bar_mix: string }) {
  const db = await createClient();
  return run(db.from("events").update(v).eq("id", id));
}

export async function setLeadStatus(id: string, status: string) {
  const db = await createClient();
  return run(db.from("leads").update({ status }).eq("id", id));
}

export async function submitLead(_: Result | null, f: FormData): Promise<Result> {
  if (s(f, "website")) return { ok: true }; // hidden field: filled only by bots
  const name = s(f, "name"), phone = s(f, "phone");
  if (name.length < 2 || phone.replace(/\D/g, "").length < 7) return fail("נא למלא שם וטלפון.");
  const db = await createClient();
  const { error } = await db.from("leads").insert({
    name, phone, kind: s(f, "kind") || "חתונה", wanted_when: s(f, "wanted_when"), guests: n(f, "guests") || null, note: s(f, "note"),
  });
  return error ? fail("השליחה נכשלה. נסו שוב.") : { ok: true };
}

export async function signOut() {
  const db = await createClient();
  await db.auth.signOut();
  redirect("/login");
}
