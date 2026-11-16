import type { Metadata } from "next";
import { CreateView } from "@/components/create/CreateView";
import { integrationStatus } from "@/lib/env";

export const metadata: Metadata = { title: "Novo projeto" };

export default function CreatePage() {
  const status = integrationStatus();
  return <CreateView transcription={status.transcription} provider={status.transcriptionProvider} ai={status.ai} aiProvider={status.aiProvider} />;
}
