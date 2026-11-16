import type { Metadata } from "next";
import { LabView } from "@/components/lab/LabView";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Laboratório de ganchos" };

export default async function LabPage() {
  const session = await getSession();
  return <LabView demo={session?.role === "demo"} />;
}
