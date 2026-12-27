import type { Metadata } from "next"
import { ClinicUsersModule } from "@/components/modules/user-management/users"

export const metadata: Metadata = { title: "Users" }

export default function Page() {
  return <ClinicUsersModule />
}
