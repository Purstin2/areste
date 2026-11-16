import type { Metadata } from "next";
import { LabView } from "@/components/lab/LabView";

export const metadata: Metadata = { title: "Laboratório de ganchos" };

export default function LabPage() {
  return <LabView />;
}
