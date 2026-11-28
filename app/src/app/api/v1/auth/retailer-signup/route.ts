import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { retailerSignupSchema } from "@/lib/utils/validation"
import { parsePhone } from "@/lib/utils/format"
import { ok, err } from "@/lib/api/response"

export async function POST(request: Request) {
  const body = await request.json()

  const result = retailerSignupSchema.safeParse({
    ...body,
    phone: parsePhone(body.phone ?? ""),
  })
  if (!result.success) {
    return err(result.error.issues[0].message, 400)
  }

  const { contactName, businessName, email, password, phone, businessCategory, cacNumber } = result.data
  const supabase = await createClient()

  const { data, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: contactName, phone, role: "retailer" },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback?redirect=/retailer/status`,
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

  // Safety net: the on_auth_user_created trigger should populate profiles,
  // but we upsert explicitly so a silent trigger failure can't leave the
  // retailer FK (retailers.id → profiles.id) dangling.
  const { error: profileError } = await admin
    .from("profiles")
    .upsert(
      {
        id: data.user.id,
        role: "retailer",
        full_name: contactName,
        phone,
      },
      { onConflict: "id" }
    )

  if (profileError) {
    console.error("profile upsert failed", profileError)
    await admin.auth.admin.deleteUser(data.user.id)
    return err("Account creation failed. Please try again.", 500)
  }

  const { error: retailerError } = await admin
    .from("retailers")
    .upsert(
      {
        id: data.user.id,
        business_name: businessName,
        category: businessCategory,
        cac_number: cacNumber ?? null,
        kyc_status: "pending_review",
        commission_rate: 0.1,
      },
      { onConflict: "id" }
    )

  if (retailerError) {
    console.error("retailer upsert failed", retailerError)
    await admin.auth.admin.deleteUser(data.user.id)
    return err("Account creation failed. Please try again.", 500)
  }

  // retailer_applications has no unique constraint on retailer_id, so naive
  // inserts would duplicate on retry. Check first, then insert.
  const { data: existingApp, error: existingAppError } = await admin
    .from("retailer_applications")
    .select("id")
    .eq("retailer_id", data.user.id)
    .maybeSingle()

  if (existingAppError) {
    console.error("retailer_applications lookup failed", existingAppError)
    await admin.auth.admin.deleteUser(data.user.id)
    return err("Account creation failed. Please try again.", 500)
  }

  if (!existingApp) {
    const { error: appError } = await admin
      .from("retailer_applications")
      .insert({
        retailer_id: data.user.id,
        step_completed: 1,
        status: "in_progress",
      })

    if (appError) {
      console.error("retailer_applications insert failed", appError)
      await admin.auth.admin.deleteUser(data.user.id)
      return err("Account creation failed. Please try again.", 500)
    }
  }

  // Mirror role into app_metadata so RBAC relies on a claim the user cannot
  // edit client-side via `auth.updateUser`. Non-fatal: user_metadata.role
  // still works as a fallback via resolveUserRole().
  const { error: roleSyncError } = await admin.auth.admin.updateUserById(
    data.user.id,
    { app_metadata: { role: "retailer" } }
  )
  if (roleSyncError) {
    console.error("app_metadata role sync failed", roleSyncError)
  }

  return ok({ message: "Check your email to confirm your account" }, 201)
}
