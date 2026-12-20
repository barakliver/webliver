// Demo data only. Replaced by the database in the next milestone.
export type Vendor = { name: string; role: string; time: string; status: "מאושר" | "בהמתנה" };
export type Task = { id: string; title: string; due: string; done: boolean };
export type EventRec = {
  id: string;
  names: string;
  kind: string;
  date: string; // ISO
  venue: string;
  guests: number;
  rsvp: number;
  tasks: Task[];
  budget: { name: string; total: number; paid: number }[];
  vendors: Vendor[];
  timeline: { time: string; title: string; who: string }[];
};

export const events: EventRec[] = [
  {
    id: "noa-itay",
    names: "נועה ואיתי",
    kind: "חתונה",
    date: "2027-03-12",
    venue: "אחוזת אלמא",
    guests: 340,
    rsvp: 218,
    tasks: [
      { id: "t1", title: "טעימות קייטרינג", due: "2026-12-28", done: false },
      { id: "t2", title: "סגירת חוזה צילום", due: "2026-12-22", done: false },
      { id: "t3", title: "אישור סקיצת עיצוב", due: "2027-01-10", done: false },
      { id: "t4", title: "מקדמה לאולם", due: "2026-11-30", done: true },
      { id: "t5", title: "פגישת היכרות", due: "2026-10-02", done: true },
    ],
    budget: [
      { name: "אולם ומזון", total: 120000, paid: 60000 },
      { name: "מוזיקה והגברה", total: 28000, paid: 14000 },
      { name: "צילום ווידאו", total: 24000, paid: 8000 },
      { name: "עיצוב ופרחים", total: 19000, paid: 19000 },
      { name: "בר ואלכוהול", total: 16000, paid: 0 },
      { name: "הפקה וניהול", total: 21000, paid: 10500 },
    ],
    vendors: [
      { name: "לחם ויין", role: "קייטרינג", time: "16:30", status: "מאושר" },
      { name: "אלון מור", role: "דיג׳יי והגברה", time: "18:00", status: "מאושר" },
      { name: "רון כספי", role: "צילום ווידאו", time: "17:15", status: "בהמתנה" },
      { name: "סטודיו לבנדר", role: "עיצוב ופרחים", time: "14:00", status: "מאושר" },
      { name: "Pour", role: "ברמנים", time: "17:45", status: "בהמתנה" },
      { name: "לייטהאוס", role: "תאורה", time: "13:00", status: "מאושר" },
      { name: "דרך המלך", role: "הסעות", time: "19:30", status: "מאושר" },
    ],
    timeline: [
      { time: "13:00", title: "כניסת תאורה והגברה", who: "לייטהאוס · אלון מור" },
      { time: "16:30", title: "קייטרינג בשטח", who: "לחם ויין" },
      { time: "18:00", title: "קבלת פנים", who: "דיג׳יי אלון מור" },
      { time: "19:30", title: "חופה", who: "רון כספי · צילום" },
      { time: "20:15", title: "פתיחת בר וריקודים", who: "Pour · ברמנים" },
    ],
  },
  {
    id: "maya-omer",
    names: "מאיה ועומר",
    kind: "חתונה",
    date: "2027-05-20",
    venue: "חוות רונית",
    guests: 280,
    rsvp: 0,
    tasks: [
      { id: "t1", title: "בחירת אולם סופית", due: "2026-12-21", done: false },
      { id: "t2", title: "הצעת מחיר דיג׳יי", due: "2027-01-05", done: false },
    ],
    budget: [
      { name: "אולם ומזון", total: 98000, paid: 20000 },
      { name: "הפקה וניהול", total: 18000, paid: 6000 },
    ],
    vendors: [{ name: "חוות רונית", role: "אולם", time: "12:00", status: "בהמתנה" }],
    timeline: [],
  },
];

export const leads = [
  { id: "l1", name: "שירה לוי", kind: "חתונה", when: "קיץ 2027", guests: 300, received: "2026-12-19", status: "חדש" },
  { id: "l2", name: "חברת אורבן", kind: "אירוע חברה", when: "פברואר 2027", guests: 120, received: "2026-12-17", status: "חדש" },
  { id: "l3", name: "דנה ויואב", kind: "חתונה", when: "ספטמבר 2027", guests: 220, received: "2026-12-10", status: "נקבעה פגישה" },
];

export const getEvent = (id: string) => events.find((e) => e.id === id);

export function daysUntil(iso: string, now = new Date()) {
  const d = new Date(iso + "T00:00:00");
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}
export const heDate = (iso: string) => iso.split("-").reverse().join(".");
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
