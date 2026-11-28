import type { Metadata } from "next"
import { UsersRolesPage } from "@/components/modules/super-admin/super-admin-pages"

export const metadata: Metadata = { title: "Users & roles" }

export default function Page() {
  return <UsersRolesPage />
}
