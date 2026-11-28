import type { Metadata } from "next"
import { MigrationPage } from "@/components/modules/super-admin/super-admin-pages"

export const metadata: Metadata = { title: "Data migration" }

export default function Page() {
  return <MigrationPage />
}
