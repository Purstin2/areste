import type { Metadata } from "next";
import { Suspense } from "react";
import { ConnectionsView } from "@/components/connections/ConnectionsView";

export const metadata: Metadata = { title: "Conexões" };

export default function ConnectionsPage() {
  return (
    <Suspense>
      <ConnectionsView />
    </Suspense>
  );
}
