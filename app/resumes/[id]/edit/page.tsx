"use client";

import { use } from "react";
import { ResumeBuilder } from "@/components/builder/ResumeBuilder";

export default function EditResumePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ResumeBuilder resumeId={id} />;
}
