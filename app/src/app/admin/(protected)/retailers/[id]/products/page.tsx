import type { Metadata } from "next";

import { AdminHeader } from "../../../_components/admin-header";
import { RetailerProductsView } from "./_components/retailer-products-view";

export const metadata: Metadata = {
  title: "Admin — Retailer products",
  description: "Upload and manage a retailer's product catalog.",
};

/**
 * Admin page for managing a single retailer's product catalog.
 *
 * The actual data fetching happens client-side because the backend uses the
 * user's Supabase access token (carried only on the browser session) rather
 * than a service-role server call. Keeping this wrapper thin mirrors how
 * the main admin dashboard composes `PendingRetailersTable`.
 */
export default async function AdminRetailerProductsPage({
  params,
}: {
  // Next 15 App Router: dynamic segment params are async.
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="min-h-screen bg-muted/20">
      <AdminHeader label="Retailer products" />
      <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
        <RetailerProductsView retailerId={id} />
      </main>
    </div>
  );
}
