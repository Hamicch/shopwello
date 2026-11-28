import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { resolveUserRole } from "@/lib/auth/role";

/**
 * Server-side auth + role guard for all retailer console routes.
 *
 * Middleware (`src/proxy.ts`) already enforces this at the edge, but we
 * re-check in the layout so that:
 *   - bypassing the middleware (misconfig, tests, direct RSC requests) still
 *     fails closed,
 *   - downstream pages can assume the viewer is a retailer.
 *
 * Strict role isolation: admins are NOT granted passage into the retailer
 * console with their admin session. They are sent home to /admin instead.
 *
 * The public `/retailer/signup` page lives in a sibling segment outside this
 * route group, so it is unaffected by the guard.
 */
export default async function RetailerProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/retailer");
  }

  const role = resolveUserRole(user);
  if (role !== "retailer") {
    redirect(role === "admin" ? "/admin" : "/chat");
  }

  return <>{children}</>;
}
