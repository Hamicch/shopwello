import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";

import { buttonVariants } from "@/components/ui/button-variants";
import { AdminHeader } from "./_components/admin-header";
import { PendingRetailersTable } from "./_components/pending-retailers-table";
import { VerifiedRetailersTable } from "./_components/verified-retailers-table";

export const metadata: Metadata = {
  title: "Admin — Retailer Applications",
  description: "Review pending retailer applications and manage catalogs.",
};

export default function AdminDashboardPage() {
  return (
    <div className="min-h-screen bg-muted/20">
      <AdminHeader label="Admin Console" />

      <main className="mx-auto max-w-6xl space-y-12 px-6 py-10">
        <section className="space-y-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Retailer applications
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Approve a retailer to unlock their storefront and enable
              admin-operated catalog uploads. Rejected retailers see the
              reason on their status page and can reapply.
            </p>
          </div>
          <PendingRetailersTable />
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Manage catalogs
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Upload product CSVs on behalf of verified retailers. Each
                upload is tagged with your admin id for audit.
              </p>
            </div>
            <Link
              href="/admin/products/upload"
              className={buttonVariants({ size: "sm" })}
            >
              <Upload className="mr-1.5 size-4" />
              Upload CSV
            </Link>
          </div>
          <VerifiedRetailersTable />
        </section>
      </main>
    </div>
  );
}
