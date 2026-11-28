#!/usr/bin/env node
/**
 * Promote an existing Supabase auth user to the ShopWello admin role.
 *
 * Usage (from `app/`):
 *   node scripts/promote-to-admin.mjs you@example.com
 *
 * What it does:
 *   1. Looks the user up in Supabase auth by email.
 *   2. Sets `app_metadata.role = 'admin'` (trustworthy for RBAC — writeable
 *      only via the service role key).
 *   3. Upserts `public.profiles.role = 'admin'` so RLS policies that consult
 *      the profiles table stay in sync.
 *
 * Requirements (loaded from root `.env` or process env):
 *   - NEXT_PUBLIC_SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadDotenv(path) {
  let text = "";
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

// Load env from common candidate locations: root `.env` (docker-compose
// style) and `app/.env.local` (local `npm run dev`). Existing process env
// takes precedence so CI overrides still win.
loadDotenv(resolve(__dirname, "../../.env"));
loadDotenv(resolve(__dirname, "../.env.local"));

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/promote-to-admin.mjs <email>");
  process.exit(1);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUserByEmail(needle) {
  // Supabase Admin API is paginated. Walk pages until we find the user or
  // run out — capped at 10k users to avoid runaway loops in pathological
  // cases.
  const perPage = 200;
  const maxPages = 50;
  for (let page = 1; page <= maxPages; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find(
      (u) => (u.email ?? "").toLowerCase() === needle.toLowerCase()
    );
    if (match) return match;
    if (data.users.length < perPage) return null;
  }
  return null;
}

try {
  const user = await findUserByEmail(email);
  if (!user) {
    console.error(`No Supabase user found with email ${email}.`);
    process.exit(2);
  }

  const nextAppMeta = { ...(user.app_metadata ?? {}), role: "admin" };
  const { error: updErr } = await supabase.auth.admin.updateUserById(user.id, {
    app_metadata: nextAppMeta,
  });
  if (updErr) {
    console.error("Failed to update app_metadata:", updErr.message);
    process.exit(3);
  }

  const { error: profileErr } = await supabase
    .from("profiles")
    .upsert({ id: user.id, role: "admin" }, { onConflict: "id" });
  if (profileErr) {
    console.error("Failed to update public.profiles.role:", profileErr.message);
    process.exit(4);
  }

  console.log(`\u2713 Promoted ${email} (${user.id}) to admin.`);
  console.log("  Sign out and sign back in to pick up the new claim.");
} catch (e) {
  console.error("Unexpected error:", e?.message ?? e);
  process.exit(5);
}
