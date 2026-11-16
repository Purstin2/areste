import type { Metadata } from "next";
import { Suspense } from "react";
import { Studio } from "@/components/editor/Studio";

export const metadata: Metadata = { title: "Studio" };

export default async function StudioPage({ params }: { params: Promise<{ projectId: string; clipId: string }> }) {
  const { projectId, clipId } = await params;
  return (
    <Suspense>
      <Studio projectId={projectId} clipId={clipId} />
    </Suspense>
  );
}
