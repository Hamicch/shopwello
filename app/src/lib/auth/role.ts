import type { User } from "@supabase/supabase-js";

export type UserRole = "buyer" | "retailer" | "admin";

const ALLOWED_ROLES: readonly UserRole[] = ["buyer", "retailer", "admin"];

function normalize(value: unknown): UserRole | null {
  if (typeof value !== "string") return null;
  return (ALLOWED_ROLES as readonly string[]).includes(value)
    ? (value as UserRole)
    : null;
}

/**
 * Resolve the role of a Supabase user.
 *
 * Order of precedence:
 *   1. `app_metadata.role` / `app_metadata.user_role` — only writable via the
 *      service_role key, so this is the trustworthy source we rely on for RBAC.
 *   2. `user_metadata.role` / `user_metadata.user_role` — writeable by the
 *      user via `auth.updateUser`, treated as a best-effort fallback while we
 *      migrate existing accounts. Signup routes mirror role into
 *      `app_metadata` so new accounts are covered by (1).
 *
 * Fail-closed: unknown / missing / tampered values collapse to "buyer", the
 * least-privileged role.
 */
export function resolveUserRole(
  user: Pick<User, "app_metadata" | "user_metadata"> | null | undefined
): UserRole {
  if (!user) return "buyer";
  const app = user.app_metadata as Record<string, unknown> | undefined;
  const usr = user.user_metadata as Record<string, unknown> | undefined;
  return (
    normalize(app?.role) ??
    normalize(app?.user_role) ??
    normalize(usr?.role) ??
    normalize(usr?.user_role) ??
    "buyer"
  );
}
