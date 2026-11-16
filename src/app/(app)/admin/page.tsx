import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminView } from "@/components/admin/AdminView";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "demo")) redirect("/dashboard");
  return <AdminView />;
}
