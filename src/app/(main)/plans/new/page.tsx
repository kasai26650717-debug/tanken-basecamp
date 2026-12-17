"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import PlanEditor from "@/components/PlanEditor";
import { Loading } from "@/components/ui";

function NewPlan() {
  const from = useSearchParams().get("from");
  return <PlanEditor from={from} />;
}

export default function NewPlanPage() {
  return <Suspense fallback={<Loading />}><NewPlan /></Suspense>;
}
