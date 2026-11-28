import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { resolveUserRole } from "@/lib/auth/role";

/**
 * Server-side auth + role guard for all admin console routes.
 *
 * Mirrors the retailer console guard: middleware (`src/proxy.ts`) handles
 * this at the edge, but re-checking in the layout means any path that
 * somehow bypasses the matcher still fails closed.
 *
 * On missing auth we send the user to `/login?redirect=/admin`; on wrong
 * role we bounce to a role-appropriate home rather than a 403 to avoid
 * advertising the existence of /admin.
 */
export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/admin");
  }

  const role = resolveUserRole(user);
  if (role !== "admin") {
    redirect(role === "retailer" ? "/retailer" : "/chat");
  }

  return <>{children}</>;
}
