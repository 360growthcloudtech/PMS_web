import type { Metadata } from "next"
import { DoctorQueue } from "@/components/modules/doctor/doctor-pages"

export const metadata: Metadata = { title: "Patient queue" }

export default function Page() {
  return <DoctorQueue base="/doctor" />
}
