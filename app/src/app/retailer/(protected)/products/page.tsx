import type { Metadata } from "next";

import { createClient } from "@/lib/supabase/server";
import { RetailerHeader } from "../_components/retailer-header";
import { RetailerProductsList } from "./_components/retailer-products-list";

export const metadata: Metadata = {
  title: "My products",
  description: "Review your ShopWello product catalog.",
};

/**
 * Retailer-facing read-only view of their own catalog.
 *
 * In Lite MVP retailers don't self-upload — an admin ingests their CSV on
 * their behalf. This page lets them verify what's live under their name
 * and open a "request update" dialog that drafts an email to support.
 *
 * Data fetching is client-side because the Python API is authed with the
 * browser's Supabase access token. The shell (header + business name) is
 * server-rendered so we can use the same lookup pattern as /retailer.
 */
export default async function RetailerProductsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: retailer } = await supabase
    .from("retailers")
    .select("business_name")
    .eq("id", user!.id)
    .maybeSingle();

  const businessName = retailer?.business_name || "your store";

  return (
    <div className="min-h-screen bg-muted/20">
      <RetailerHeader businessName={businessName} />

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My products</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This is the read-only view of what&apos;s currently listed under
            <span className="mx-1 font-medium text-foreground">
              {businessName}
            </span>
            . Need to edit pricing, stock, or add new products? Send the
            update to our team and we&apos;ll push it for you.
          </p>
        </div>

        <RetailerProductsList businessName={businessName} />
      </main>
    </div>
  );
}
