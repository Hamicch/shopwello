"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { formatNaira, formatRelativeTime } from "@/lib/utils/format";
import {
  PythonApiError,
  getAdminRetailerProducts,
  type AdminRetailerProductsResponse,
  type ProductListItem,
} from "@/lib/api/python";

import { CsvUploadForm } from "../../../../_components/csv-upload-form";

type ViewState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: AdminRetailerProductsResponse };

async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export function RetailerProductsView({ retailerId }: { retailerId: string }) {
  const [state, setState] = useState<ViewState>({ kind: "loading" });

  // Initial state is already "loading", so on the mount-triggered effect
  // we skip the loading reset — that would be a synchronous setState in
  // the effect body (legit React Hooks lint). Retry passes isRefresh=true
  // and an upload-success re-fetch also passes it to re-show the spinner.
  const fetchProducts = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setState({ kind: "loading" });
      try {
        const token = await getAccessToken();
        if (!token) {
          setState({
            kind: "error",
            message: "Your session has expired. Sign in again.",
          });
          return;
        }
        const data = await getAdminRetailerProducts(token, retailerId);
        setState({ kind: "ready", data });
      } catch (e) {
        const message =
          e instanceof PythonApiError
            ? e.detail
            : "Failed to load this retailer's products.";
        setState({ kind: "error", message });
      }
    },
    [retailerId]
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchProducts();
  }, [fetchProducts]);

  const products = useMemo(
    () => (state.kind === "ready" ? state.data.products : []),
    [state]
  );
  const businessName =
    state.kind === "ready" ? state.data.retailer.businessName : null;

  const stats = useMemo(() => {
    const active = products.filter((p) => p.isActive).length;
    const inactive = products.length - active;
    return { total: products.length, active, inactive };
  }, [products]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to admin console
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            {businessName ?? "Retailer products"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You&apos;re uploading on behalf of this retailer. Every product
            created here is tagged with your user id and tied to their
            storefront for audit.
          </p>
        </div>

        {state.kind === "ready" && (
          <div className="flex gap-2 text-xs">
            <Badge variant="outline" className="px-2.5 py-1">
              Total {stats.total}
            </Badge>
            <Badge variant="outline" className="px-2.5 py-1">
              Active {stats.active}
            </Badge>
            {stats.inactive > 0 && (
              <Badge variant="outline" className="px-2.5 py-1 text-muted-foreground">
                Inactive {stats.inactive}
              </Badge>
            )}
          </div>
        )}
      </div>

      <CsvUploadForm
        retailerId={retailerId}
        onUploaded={() => {
          // Refresh the product list so the admin immediately sees what changed.
          void fetchProducts(true);
        }}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Current catalog</h2>
          {state.kind === "ready" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fetchProducts(true)}
              className="text-muted-foreground"
            >
              Refresh
            </Button>
          )}
        </div>

        {state.kind === "loading" && (
          <div className="flex items-center gap-2 rounded-xl border bg-muted/30 p-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading products…
          </div>
        )}

        {state.kind === "error" && (
          <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            <span>{state.message}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchProducts(true)}
            >
              Retry
            </Button>
          </div>
        )}

        {state.kind === "ready" && products.length === 0 && (
          <div className="rounded-xl border bg-muted/30 p-10 text-center text-sm text-muted-foreground">
            This retailer has no products yet. Upload a CSV above to seed
            their catalog.
          </div>
        )}

        {state.kind === "ready" && products.length > 0 && (
          <ProductsTable products={products} />
        )}
      </section>
    </div>
  );
}

function ProductsTable({ products }: { products: ProductListItem[] }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <div className="max-h-[640px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium text-right">Price</th>
              <th className="px-4 py-3 font-medium text-right">Stock</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground">{p.title}</div>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    {p.sku && <span>SKU {p.sku}</span>}
                    {p.source && <span>via {p.source}</span>}
                  </div>
                </td>
                <td className="px-4 py-3 align-top text-muted-foreground">
                  {p.category || "—"}
                </td>
                <td className="px-4 py-3 text-right align-top font-medium">
                  {formatNaira(p.priceKobo)}
                </td>
                <td className="px-4 py-3 text-right align-top">
                  {p.stockCount}
                </td>
                <td className="px-4 py-3 align-top">
                  {p.isActive ? (
                    <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300">
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">
                      Inactive
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                  {p.updatedAt ? formatRelativeTime(p.updatedAt) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
