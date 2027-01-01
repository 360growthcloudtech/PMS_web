import type { Metadata } from "next"
import { TreatmentsModule } from "@/components/modules/admin/treatments"

export const metadata: Metadata = { title: "Treatments" }

export default function Page() {
  return <TreatmentsModule />
}
