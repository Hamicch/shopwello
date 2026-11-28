"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Mail, Package } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { formatNaira, formatRelativeTime } from "@/lib/utils/format";
import {
  PythonApiError,
  getRetailerOwnProducts,
  type ProductListItem,
} from "@/lib/api/python";

// Where "Request update" drafts go. Surface-level config — replace with an
// env var / in-app ticket pipeline once that exists.
const SUPPORT_EMAIL = "support@shopwello.com";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; products: ProductListItem[] };

async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export function RetailerProductsList({
  businessName,
}: {
  businessName: string;
}) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [requestFor, setRequestFor] = useState<ProductListItem | null>(null);
  const [generalRequestOpen, setGeneralRequestOpen] = useState(false);

  // Initial state is already "loading" so we avoid a synchronous setState
  // inside the mount effect. The Retry button opts into the reset.
  const fetchList = useCallback(async (isRefresh = false) => {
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
      const { products } = await getRetailerOwnProducts(token);
      setState({ kind: "ready", products });
    } catch (e) {
      const message =
        e instanceof PythonApiError ? e.detail : "Failed to load your products.";
      setState({ kind: "error", message });
    }
  }, []);

  useEffect(() => {
    // Load-on-mount is the explicit use case for useEffect per React docs.
    // `fetchList(false)` does NOT call setState synchronously — the first
    // setState fires only inside the async callback, after `await`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchList();
  }, [fetchList]);

  const stats = useMemo(() => {
    if (state.kind !== "ready") return { total: 0, active: 0, inactive: 0 };
    const active = state.products.filter((p) => p.isActive).length;
    return {
      total: state.products.length,
      active,
      inactive: state.products.length - active,
    };
  }, [state]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

        <Button size="sm" onClick={() => setGeneralRequestOpen(true)}>
          <Mail className="mr-1.5 size-3.5" />
          Request catalog update
        </Button>
      </div>

      {state.kind === "loading" && (
        <div className="flex items-center gap-2 rounded-xl border bg-muted/30 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading your products…
        </div>
      )}

      {state.kind === "error" && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          <span>{state.message}</span>
          <Button variant="outline" size="sm" onClick={() => fetchList(true)}>
            Retry
          </Button>
        </div>
      )}

      {state.kind === "ready" && state.products.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-muted/30 p-10 text-center">
          <Package className="size-8 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">No products listed yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Send your catalog to our team and we&apos;ll get it live under
              your store.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setGeneralRequestOpen(true)}
          >
            <Mail className="mr-1.5 size-3.5" />
            Send catalog to support
          </Button>
        </div>
      )}

      {state.kind === "ready" && state.products.length > 0 && (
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
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {state.products.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{p.title}</div>
                      {p.sku && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          SKU {p.sku}
                        </div>
                      )}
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
                    <td className="px-4 py-3 text-right align-top">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRequestFor(p)}
                      >
                        Request update
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RequestUpdateDialog
        open={requestFor !== null}
        onOpenChange={(open) => {
          if (!open) setRequestFor(null);
        }}
        businessName={businessName}
        product={requestFor}
      />

      <RequestUpdateDialog
        open={generalRequestOpen}
        onOpenChange={setGeneralRequestOpen}
        businessName={businessName}
        product={null}
      />
    </div>
  );
}

function RequestUpdateDialog({
  open,
  onOpenChange,
  businessName,
  product,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessName: string;
  product: ProductListItem | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Key the content so each distinct target (general request or a
          specific product) remounts with fresh local state. This avoids
          syncing the textarea to props via a setState-in-effect. */}
      <DialogContent key={product?.id ?? "general"}>
        <RequestUpdateForm
          businessName={businessName}
          product={product}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function buildInitialRequestBody(
  businessName: string,
  product: ProductListItem | null
): string {
  if (!product) {
    return `Hi ShopWello team,\n\nI'd like to update my catalog for ${businessName}. Attached is the new CSV / list of changes.\n\nThanks.`;
  }
  return (
    `Hi ShopWello team,\n\n` +
    `Please update this product under ${businessName}:\n\n` +
    `• Title: ${product.title}\n` +
    (product.sku ? `• SKU: ${product.sku}\n` : "") +
    `• Current price: ${formatNaira(product.priceKobo)}\n` +
    `• Current stock: ${product.stockCount}\n\n` +
    `What I'd like to change:\n- \n\n` +
    `Thanks.`
  );
}

function RequestUpdateForm({
  businessName,
  product,
  onClose,
}: {
  businessName: string;
  product: ProductListItem | null;
  onClose: () => void;
}) {
  // `useState(fn)` runs the initializer once on mount. Because the parent
  // keys this component by product id, switching targets remounts with a
  // fresh draft — no effect needed to keep `body` in sync with props.
  const [body, setBody] = useState(() =>
    buildInitialRequestBody(businessName, product)
  );

  const subject = product
    ? `Product update request — ${businessName} — ${product.title}`
    : `Catalog update request — ${businessName}`;

  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {product ? "Request a product update" : "Request a catalog update"}
        </DialogTitle>
        <DialogDescription>
          Our team will apply the change for you. Review the draft below —
          opening it will hand it off to your email client.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2 text-xs text-muted-foreground">
        <div>
          <span className="font-medium text-foreground">To:</span>{" "}
          {SUPPORT_EMAIL}
        </div>
        <div>
          <span className="font-medium text-foreground">Subject:</span>{" "}
          {subject}
        </div>
      </div>

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={10}
        className="w-full resize-y rounded-lg border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
      />

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <a href={mailtoHref} onClick={onClose} className={buttonVariants()}>
          <Mail className="mr-1.5 size-3.5" />
          Open in email
        </a>
      </DialogFooter>
    </>
  );
}
