"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  PythonApiError,
  getAdminVerifiedRetailers,
  type AdminRetailer,
} from "@/lib/api/python";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; retailers: AdminRetailer[] };

async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

/**
 * Entry point into the admin catalog-upload flow.
 *
 * Pending retailers live above this — once a retailer is approved they
 * appear here, and the admin clicks "Manage products" to open the CSV
 * upload page scoped to that retailer.
 */
export function VerifiedRetailersTable() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  // Initial state is already "loading", so on mount we skip the reset to
  // avoid a synchronous setState inside the effect (which the React Hooks
  // lint correctly flags). The explicit Retry button passes `isRefresh`.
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
      const { retailers } = await getAdminVerifiedRetailers(token);
      setState({ kind: "ready", retailers });
    } catch (e) {
      const message =
        e instanceof PythonApiError
          ? e.detail
          : "Failed to load verified retailers.";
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

  if (state.kind === "loading") {
    return (
      <div className="flex items-center gap-2 rounded-xl border bg-muted/30 p-6 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Loading verified retailers…
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
        <span>{state.message}</span>
        <Button variant="outline" size="sm" onClick={() => fetchList(true)}>
          Retry
        </Button>
      </div>
    );
  }

  if (state.retailers.length === 0) {
    return (
      <div className="rounded-xl border bg-muted/30 p-10 text-center text-sm text-muted-foreground">
        No verified retailers yet. Once you approve an application above, it
        will appear here ready for catalog upload.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Business</th>
            <th className="px-4 py-3 font-medium">Contact</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {state.retailers.map((r) => (
            <tr key={r.id} className="border-b last:border-0">
              <td className="px-4 py-3">
                <div className="font-medium">{r.businessName || "—"}</div>
                {r.cacNumber && (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    CAC {r.cacNumber}
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                <div>{r.contactName || "—"}</div>
                {r.phone && (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {r.phone}
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                {r.category ? (
                  <Badge variant="outline">{r.category}</Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end">
                  <Link
                    href={`/admin/retailers/${r.id}/products`}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    Manage products
                    <ArrowUpRight className="ml-1 size-3.5" />
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
