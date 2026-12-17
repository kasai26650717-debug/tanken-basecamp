"use client";

import { useParams } from "next/navigation";
import PlanEditor from "@/components/PlanEditor";

export default function EditPlanPage() {
  const { id } = useParams<{ id: string }>();
  return <PlanEditor id={id} />;
}
