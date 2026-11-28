import { createClient } from "@/lib/supabase/server"
import { loginSchema } from "@/lib/utils/validation"
import { ok, err } from "@/lib/api/response"
import { resolveUserRole } from "@/lib/auth/role"

export async function POST(request: Request) {
  const body = await request.json()

  const result = loginSchema.safeParse(body)
  if (!result.success) {
    return err(result.error.issues[0].message, 400)
  }

  const { email, password } = result.data
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return err("Invalid email or password", 401)
  }

  const role = resolveUserRole(data.user)

  return ok({ user: { id: data.user.id, email: data.user.email, role } })
}
