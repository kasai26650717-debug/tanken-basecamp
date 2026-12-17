"use client";

import { useParams } from "next/navigation";
import GearEditor from "@/components/GearEditor";

export default function EditGearPage() {
  const { id } = useParams<{ id: string }>();
  return <GearEditor id={id} />;
}
