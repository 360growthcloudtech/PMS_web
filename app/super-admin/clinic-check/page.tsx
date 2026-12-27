import type { Metadata } from "next"
import { ClinicCheckModule } from "@/components/modules/admin/clinic-check"

export const metadata: Metadata = { title: "Clinic check" }

export default function Page() {
  return <ClinicCheckModule />
}
