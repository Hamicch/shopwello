import type { Metadata } from "next";

import { AdminHeader } from "../../_components/admin-header";
import { UploadView } from "./_components/upload-view";

export const metadata: Metadata = {
  title: "Admin — Upload product CSV",
  description:
    "Pick a verified retailer and upload their product catalog in a single flow.",
};

/**
 * Standalone "pick a retailer → upload CSV" flow.
 *
 * Complements the drill-down entry point at `/admin/retailers/[id]/products`
 * — same underlying upload engine (`CsvUploadForm`), just a different way
 * in. Data fetching happens client-side because the backend uses the
 * user's Supabase access token.
 */
export default function AdminProductsUploadPage() {
  return (
    <div className="min-h-screen bg-muted/20">
      <AdminHeader label="Upload product CSV" />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-10">
        <UploadView />
      </main>
    </div>
  );
}
