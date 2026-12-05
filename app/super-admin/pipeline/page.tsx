import type { Metadata } from "next"
import { PipelineDashboard } from "@/components/modules/admin/pipeline"

export const metadata: Metadata = { title: "Consultation & Package Pipeline" }

export default function Page() {
  return <PipelineDashboard base="/super-admin" />
}
