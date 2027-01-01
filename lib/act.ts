import { toast } from "sonner"
import { ApiError } from "@/lib/api/client"

/** Runs a change that has no form: a switch or a button. Says that it worked, or why not. */
export async function act(work: Promise<void>, done: string, description?: string) {
  try {
    await work
    toast.success(done, { description })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    toast.error(error.message)
  }
}
