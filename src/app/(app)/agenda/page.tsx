import type { Metadata } from "next";
import { Suspense } from "react";
import { AgendaView } from "@/components/agenda/AgendaView";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage() {
  const session = await getSession();
  return (
    <Suspense>
      <AgendaView demo={session?.role === "demo"} />
    </Suspense>
  );
}
