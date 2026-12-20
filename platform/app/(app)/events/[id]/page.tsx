import { notFound } from "next/navigation";
import { getEvent } from "@/lib/db";
import { daysUntil } from "@/lib/util";
import { EventView } from "./EventView";

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const event = await getEvent(id);
  if (!event) notFound();
  return <EventView event={event} days={daysUntil(event.event_date)} initialTab={t} />;
}
