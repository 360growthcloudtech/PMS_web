import type { Metadata } from "next"
import { DoctorProfile } from "@/components/modules/doctor/doctor-pages"

export const metadata: Metadata = { title: "Profile" }

export default function Page() {
  return <DoctorProfile />
}
