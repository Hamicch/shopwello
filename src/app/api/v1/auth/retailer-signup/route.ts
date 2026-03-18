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
      data: { full_name: contactName, role: "retailer" },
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

  const admin = createAdminClient()
  const { error: retailerError } = await admin.from("retailers").insert({
    id: data.user.id,
    business_name: businessName,
    category: businessCategory,
    cac_number: cacNumber ?? null,
    kyc_status: "pending_review",
    commission_rate: 0.1,
  })

  if (retailerError) {
    return err("Account created but retailer profile setup failed", 500)
  }

  const { error: appError } = await admin.from("retailer_applications").insert({
    retailer_id: data.user.id,
    step_completed: 1,
    status: "in_progress",
  })

  if (appError) {
    return err("Account created but application record setup failed", 500)
  }

  return ok({ message: "Check your email to confirm your account" }, 201)
}
