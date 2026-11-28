import { createClient } from "@/lib/supabase/server"
import { err } from "@/lib/api/response"

type Role = "buyer" | "retailer" | "admin"

export async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

export function requireRole(userRole: string | undefined, allowed: Role[]): Response | null {
  if (!allowed.includes(userRole as Role)) {
    return err("Forbidden", 403)
  }
  return null
}
