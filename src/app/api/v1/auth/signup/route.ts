import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { buyerSignupSchema } from "@/lib/utils/validation"
import { ok, err } from "@/lib/api/response"

export async function POST(request: Request) {
  const body = await request.json()

  const result = buyerSignupSchema.safeParse(body)
  if (!result.success) {
    return err(result.error.issues[0].message, 400)
  }

  const { fullName, email, password, phone } = result.data
  const supabase = await createClient()

  const { data, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, phone, role: "buyer" },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
    },
  })

  if (signUpError) {
    if (signUpError.message.includes("already registered")) {
      return err("An account with this email already exists", 409)
    }
    return err(signUpError.message, 400)
  }

  if (!data.user) {
    return err("Signup failed", 500)
  }

  const admin = createAdminClient()
  const { error: buyerError } = await admin
    .from("buyers")
    .insert({ id: data.user.id, phone, zone_id: null })

  if (buyerError) {
    return err("Account created but profile setup failed", 500)
  }

  return ok({ message: "Check your email to confirm your account" }, 201)
}
