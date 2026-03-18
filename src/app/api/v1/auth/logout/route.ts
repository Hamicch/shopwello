import { createClient } from "@/lib/supabase/server"
import { ok, err } from "@/lib/api/response"

export async function POST() {
  const supabase = await createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    return err("Logout failed", 500)
  }

  return ok({ success: true })
}
