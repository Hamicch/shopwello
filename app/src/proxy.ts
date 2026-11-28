import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { resolveUserRole } from "@/lib/auth/role";

// Path prefixes that require authentication and the exact role that owns them.
// `/chat` is the conversational buyer surface — retailers navigating here
// directly (e.g. by editing the URL) should be bounced to their own console
// rather than silently dropping into the buyer experience.
const BUYER_PREFIXES = ["/chat", "/cart", "/checkout", "/orders"];
const RETAILER_PREFIXES = ["/retailer"];
const ADMIN_PREFIXES = ["/admin"];

// Public escape hatches inside an otherwise protected prefix.
// `/retailer/signup` is the onboarding entry-point and must be reachable
// without a session.
const PUBLIC_PATHS = new Set<string>(["/retailer/signup"]);

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

// Single source of truth for "where does this role belong?". Kept in sync
// with `defaultDestinationForRole` in the login form so both edges of the
// redirect contract agree.
function roleHome(role: "buyer" | "retailer" | "admin"): string {
  if (role === "admin") return "/admin";
  if (role === "retailer") return "/retailer";
  return "/chat";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always refresh the Supabase session so downstream server code sees
  // up-to-date cookies, regardless of whether the route is protected.
  const { supabaseResponse, user } = await updateSession(request);

  const isPublic = PUBLIC_PATHS.has(pathname);
  const needsBuyerAccess = !isPublic && matchesPrefix(pathname, BUYER_PREFIXES);
  const needsRetailerAccess = !isPublic && matchesPrefix(pathname, RETAILER_PREFIXES);
  const needsAdminAccess = !isPublic && matchesPrefix(pathname, ADMIN_PREFIXES);

  if ((needsBuyerAccess || needsRetailerAccess || needsAdminAccess) && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const role = resolveUserRole(user);

    // Strict role isolation: each role can only enter its own protected
    // surface. Admins explicitly do NOT get a backstage pass into buyer
    // or retailer UIs — they are bounced to /admin. If an admin needs to
    // reproduce a buyer/retailer issue, they should use a separate test
    // account rather than cross the membrane with their admin session.
    if (needsBuyerAccess && role !== "buyer") {
      return NextResponse.redirect(
        new URL(roleHome(role), request.url)
      );
    }
    if (needsRetailerAccess && role !== "retailer") {
      return NextResponse.redirect(
        new URL(roleHome(role), request.url)
      );
    }
    if (needsAdminAccess && role !== "admin") {
      // Silently bounce non-admins to a role-appropriate home rather than
      // advertising the existence of /admin via a 403 page.
      return NextResponse.redirect(
        new URL(roleHome(role), request.url)
      );
    }
  }

  return supabaseResponse;
}

// Next.js 16 replaced the `middleware.ts` convention with `proxy.ts` — the
// framework statically parses this `config` literal at build time, so it
// must live in the proxy entrypoint itself (no re-exports, no indirection).
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     * - static asset extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
