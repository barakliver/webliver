export function daysUntil(iso: string, now = new Date()) {
  const d = new Date(iso + "T00:00:00");
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}
export const heDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
