import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { getSession } from "@/lib/session";
import { firstName } from "@/lib/utils";

export const metadata: Metadata = { title: "Início" };

export default async function DashboardPage() {
  const session = await getSession();
  return <DashboardView firstName={firstName(session?.name)} demo={session?.role === "demo"} />;
}
