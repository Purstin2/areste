import type { Metadata } from "next";
import { ConnectionsView } from "@/components/connections/ConnectionsView";
import { integrationStatus } from "@/lib/env";

export const metadata: Metadata = { title: "Conexões" };

export default function ConnectionsPage() {
  const s = integrationStatus();
  return <ConnectionsView youtubeKey={s.youtube} googleLogin={s.google} />;
}
