"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import type {
  AdminRetailer,
  ProductCsvUploadSuccess,
} from "@/lib/api/python";

import { CsvUploadForm } from "../../../_components/csv-upload-form";
import { RetailerPicker } from "../../../_components/retailer-picker";

type LastUpload = {
  retailerId: string;
  businessName: string;
  result: ProductCsvUploadSuccess;
};

/**
 * Composes the retailer picker + CSV upload form for the standalone
 * upload page. Keeps the last successful upload around so the admin
 * can jump straight into that retailer's catalog to verify — without
 * navigating away from this page if they want to upload again.
 */
export function UploadView() {
  const [selected, setSelected] = useState<AdminRetailer | null>(null);
  const [lastUpload, setLastUpload] = useState<LastUpload | null>(null);

  const handlePickerChange = (_id: string | null, retailer: AdminRetailer | null) => {
    setSelected(retailer);
    // Clear the previous success CTA when switching retailers so the
    // "View catalog" link always refers to the current upload target.
    setLastUpload(null);
  };

  const handleUploaded = (result: ProductCsvUploadSuccess) => {
    if (!selected) return;
    setLastUpload({
      retailerId: selected.id,
      businessName: selected.businessName || "this retailer",
      result,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to admin console
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          Upload product CSV
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Pick the retailer you&apos;re uploading for, then choose a CSV.
          Uploads are tagged with your admin id for audit. You can upload
          multiple times on this page — re-select a retailer to switch.
        </p>
      </div>

      <section className="space-y-4 rounded-xl border bg-background p-5">
        <RetailerPicker
          value={selected?.id ?? null}
          onChange={handlePickerChange}
        />
      </section>

      {/* Keying on retailer id unmounts the form when the selection
          changes, wiping any lingering banners from the previous retailer. */}
      {selected ? (
        <CsvUploadForm
          key={selected.id}
          retailerId={selected.id}
          onUploaded={handleUploaded}
        />
      ) : (
        <section className="rounded-xl border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
          Select a retailer above to enable the upload form.
        </section>
      )}

      {lastUpload && (
        <aside className="flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-medium text-emerald-900 dark:text-emerald-200">
              Catalog updated for {lastUpload.businessName}.
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {lastUpload.result.inserted} new, {lastUpload.result.updated}{" "}
              updated, {lastUpload.result.embedded} indexed for search. Upload
              another file above, or inspect the full catalog below.
            </div>
          </div>
          <Link
            href={`/admin/retailers/${lastUpload.retailerId}/products`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View full catalog
            <ArrowUpRight className="ml-1 size-3.5" />
          </Link>
        </aside>
      )}
    </div>
  );
}
