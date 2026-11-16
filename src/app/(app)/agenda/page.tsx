import type { Metadata } from "next";
import { Suspense } from "react";
import { AgendaView } from "@/components/agenda/AgendaView";

export const metadata: Metadata = { title: "Agenda" };

export default function AgendaPage() {
  return (
    <Suspense>
      <AgendaView />
    </Suspense>
  );
}
