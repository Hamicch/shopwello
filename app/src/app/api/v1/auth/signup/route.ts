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

  // Supabase anti-enumeration: duplicate email returns a fake user with
  // empty identities and no row in auth.users. Detect and 409.
  if (!data.user.identities || data.user.identities.length === 0) {
    return err("An account with this email already exists", 409)
  }

  const admin = createAdminClient()

  // Create the profile explicitly instead of relying on the on_auth_user_created
  // trigger, which is unreliable on hosted Supabase. Upsert is safe even if
  // the trigger did fire.
  const { error: profileError } = await admin
    .from("profiles")
    .upsert(
      {
        id: data.user.id,
        role: "buyer",
        full_name: fullName,
        phone,
      },
      { onConflict: "id" }
    )

  if (profileError) {
    console.error("profile upsert failed", profileError)
    await admin.auth.admin.deleteUser(data.user.id)
    return err("Account creation failed. Please try again.", 500)
  }

  const { error: buyerError } = await admin
    .from("buyers")
    .upsert(
      { id: data.user.id, phone, zone_id: null },
      { onConflict: "id" }
    )

  if (buyerError) {
    console.error("buyer upsert failed", buyerError)
    await admin.auth.admin.deleteUser(data.user.id)
    return err("Account creation failed. Please try again.", 500)
  }

  // Mirror role into app_metadata so RBAC relies on a claim the user cannot
  // edit client-side via `auth.updateUser`. Non-fatal: user_metadata.role
  // still works as a fallback via resolveUserRole().
  const { error: roleSyncError } = await admin.auth.admin.updateUserById(
    data.user.id,
    { app_metadata: { role: "buyer" } }
  )
  if (roleSyncError) {
    console.error("app_metadata role sync failed", roleSyncError)
  }

  return ok({ message: "Check your email to confirm your account" }, 201)
}
