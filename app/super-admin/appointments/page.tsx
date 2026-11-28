import type { Metadata } from "next"
import { AppointmentsModule } from "@/components/modules/admin/appointments"

export const metadata: Metadata = { title: "Appointments" }

export default function Page() {
  return <AppointmentsModule base="/super-admin" />
}
