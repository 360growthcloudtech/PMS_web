import type { Metadata } from "next"
import { UserRolesModule } from "@/components/modules/user-management/user-roles"

export const metadata: Metadata = { title: "User roles" }

export default function Page() {
  return <UserRolesModule />
}
