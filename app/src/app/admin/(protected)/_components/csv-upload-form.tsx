"use client";

import { useCallback, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  PythonApiError,
  isProductCsvUploadErrorDetail,
  uploadAdminRetailerProducts,
  type ProductCsvUploadSuccess,
} from "@/lib/api/python";

// Must match the backend cap in `admin.upload_retailer_products`. Mirrored
// here so we can reject oversized files before a round-trip.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Must match `catalog_csv.REQUIRED_COLUMNS` + `OPTIONAL_COLUMNS`. Used in
// the help banner so admins can copy/paste a header row without guessing.
const CSV_HEADER =
  "title,description,category,price_kobo,stock,image_urls,sku,status";

type UploadState =
  | { kind: "idle" }
  | { kind: "uploading" }
  | { kind: "success"; result: ProductCsvUploadSuccess }
  | {
      kind: "error";
      message: string;
      errors: Array<{ line: number; message: string }>;
      warnings: Array<{ line: number; message: string }>;
    };

async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export interface CsvUploadFormProps {
  retailerId: string;
  /**
   * Fired after a successful upload. Parent uses this to refresh any
   * sibling views (e.g. the retailer's current catalog table) or to
   * render follow-up CTAs like "View full catalog".
   */
  onUploaded?: (result: ProductCsvUploadSuccess) => void;
  /**
   * When false the upload control is greyed out — used on the standalone
   * upload page before a retailer is picked.
   */
  disabled?: boolean;
}

/**
 * Self-contained CSV upload panel scoped to a single retailer.
 *
 * Used in two places today:
 *  1. `/admin/retailers/[id]/products` — drill-down per-retailer view.
 *  2. `/admin/products/upload` — standalone "pick a retailer + upload" page.
 *
 * Owns its own state (idle / uploading / success / error) and validates
 * file size locally before hitting the API, so admins get instant feedback
 * on oversized uploads.
 */
export function CsvUploadForm({
  retailerId,
  onUploaded,
  disabled = false,
}: CsvUploadFormProps) {
  const [upload, setUpload] = useState<UploadState>({ kind: "idle" });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilePicked = useCallback(
    async (file: File) => {
      if (file.size > MAX_UPLOAD_BYTES) {
        setUpload({
          kind: "error",
          message: `File is ${(file.size / (1024 * 1024)).toFixed(1)}MB — the cap is ${
            MAX_UPLOAD_BYTES / (1024 * 1024)
          }MB.`,
          errors: [],
          warnings: [],
        });
        return;
      }
      setUpload({ kind: "uploading" });
      try {
        const token = await getAccessToken();
        if (!token) {
          setUpload({
            kind: "error",
            message: "Session expired. Sign in again.",
            errors: [],
            warnings: [],
          });
          return;
        }
        const result = await uploadAdminRetailerProducts(token, retailerId, file);
        setUpload({ kind: "success", result });
        onUploaded?.(result);
      } catch (e) {
        if (e instanceof PythonApiError) {
          const body = e.body;
          if (isProductCsvUploadErrorDetail(body)) {
            setUpload({
              kind: "error",
              message: body.message,
              errors: body.errors,
              warnings: body.warnings,
            });
            return;
          }
          setUpload({
            kind: "error",
            message: e.detail,
            errors: [],
            warnings: [],
          });
          return;
        }
        setUpload({
          kind: "error",
          message: "Upload failed. Please try again.",
          errors: [],
          warnings: [],
        });
      } finally {
        // Allow picking the same file again after a retry.
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [retailerId, onUploaded]
  );

  const isUploading = upload.kind === "uploading";
  const isInert = disabled || isUploading;

  return (
    <section className="space-y-3 rounded-xl border bg-background p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Upload product CSV</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Concierge upload — the retailer sends you their catalog, you
            validate and push it here. Rows with a{" "}
            <code className="text-xs">sku</code> upsert; rows without one
            create new products each time, so send retailers a template with
            SKUs.
          </p>
        </div>

        <label
          className={
            "inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-primary/40 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary transition hover:bg-primary/10" +
            (isInert ? " pointer-events-none opacity-60" : "")
          }
        >
          {isUploading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Uploading…
            </>
          ) : (
            <>
              <Upload className="size-4" />
              Choose CSV
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            disabled={isInert}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFilePicked(f);
            }}
          />
        </label>
      </div>

      <div className="rounded-lg border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 font-medium text-foreground">
          <FileSpreadsheet className="size-3.5" />
          Expected header (copy this into row 1)
        </div>
        <pre className="mt-1.5 overflow-x-auto rounded bg-background px-2 py-1 font-mono text-[11px]">
          {CSV_HEADER}
        </pre>
        <p className="mt-2">
          Required:{" "}
          <code className="text-[11px]">
            title, description, category, price_kobo, stock, image_urls
          </code>
          . Optional: <code className="text-[11px]">sku, status</code>. Prices
          are in kobo (₦1 = 100 kobo). Up to 500 rows, 5MB per upload.
        </p>
      </div>

      {upload.kind === "success" && (
        <SuccessBanner
          result={upload.result}
          onDismiss={() => setUpload({ kind: "idle" })}
        />
      )}

      {upload.kind === "error" && (
        <ErrorBanner
          upload={upload}
          onDismiss={() => setUpload({ kind: "idle" })}
        />
      )}
    </section>
  );
}

function SuccessBanner({
  result,
  onDismiss,
}: {
  result: ProductCsvUploadSuccess;
  onDismiss: () => void;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <div>
            <div className="font-medium text-emerald-900 dark:text-emerald-200">
              Upload complete.
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {result.inserted} new, {result.updated} updated,{" "}
              {result.embedded} indexed for search.
            </div>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>

      {result.warnings.length > 0 && (
        <WarningsList warnings={result.warnings} tone="success" />
      )}
    </div>
  );
}

function ErrorBanner({
  upload,
  onDismiss,
}: {
  upload: Extract<UploadState, { kind: "error" }>;
  onDismiss: () => void;
}) {
  const hasRowErrors = upload.errors.length > 0;
  return (
    <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div>
            <div className="font-medium text-destructive">{upload.message}</div>
            {hasRowErrors && (
              <div className="mt-0.5 text-xs text-muted-foreground">
                Nothing was saved — fix these rows and retry.
              </div>
            )}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>

      {hasRowErrors && (
        <ul className="space-y-1 rounded-md bg-background/50 p-2 font-mono text-[11px]">
          {upload.errors.slice(0, 20).map((err) => (
            <li key={`${err.line}-${err.message}`} className="flex gap-2">
              <span className="shrink-0 text-muted-foreground">
                line {err.line}
              </span>
              <span className="text-destructive">{err.message}</span>
            </li>
          ))}
          {upload.errors.length > 20 && (
            <li className="text-muted-foreground">
              …and {upload.errors.length - 20} more.
            </li>
          )}
        </ul>
      )}

      {upload.warnings.length > 0 && (
        <WarningsList warnings={upload.warnings} tone="error" />
      )}
    </div>
  );
}

function WarningsList({
  warnings,
  tone,
}: {
  warnings: Array<{ line: number; message: string }>;
  tone: "success" | "error";
}) {
  return (
    <div
      className={
        "rounded-md p-2 text-xs " +
        (tone === "success" ? "bg-background/40" : "bg-background/60")
      }
    >
      <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
        <Info className="size-3.5" />
        Warnings ({warnings.length})
      </div>
      <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-muted-foreground">
        {warnings.slice(0, 10).map((w) => (
          <li key={`${w.line}-${w.message}`}>
            line {w.line}: {w.message}
          </li>
        ))}
        {warnings.length > 10 && <li>…and {warnings.length - 10} more.</li>}
      </ul>
    </div>
  );
}
