import type { Metadata } from "next"
import { SuperAdminProfilePage } from "@/components/modules/super-admin/super-admin-pages"

export const metadata: Metadata = { title: "My Profile" }

export default function Page() {
  return <SuperAdminProfilePage />
}
