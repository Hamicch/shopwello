"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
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

export interface RetailerPickerProps {
  value: string | null;
  onChange: (retailerId: string | null, retailer: AdminRetailer | null) => void;
  disabled?: boolean;
}

/**
 * Native <select> picker for verified retailers, used on the standalone
 * /admin/products/upload page. Keeps the bundle lean (no combobox lib)
 * while still giving accessible keyboard + mobile behaviour.
 *
 * Emits `onChange` with both the id and the full retailer row so callers
 * can render follow-up context (business name, CAC, etc.) without an
 * extra lookup.
 */
export function RetailerPicker({
  value,
  onChange,
  disabled = false,
}: RetailerPickerProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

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
    // Load-on-mount: the first setState happens asynchronously after
    // `await`, so the React Hooks lint rule isn't violated in practice.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchList();
  }, [fetchList]);

  if (state.kind === "loading") {
    return (
      <div className="flex items-center gap-2 rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Loading verified retailers…
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
        <span className="flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          {state.message}
        </span>
        <Button variant="outline" size="sm" onClick={() => fetchList(true)}>
          Retry
        </Button>
      </div>
    );
  }

  const { retailers } = state;

  if (retailers.length === 0) {
    return (
      <div className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
        No verified retailers yet. Approve a pending application on the{" "}
        <a href="/admin" className="font-medium text-foreground underline">
          admin console
        </a>{" "}
        first, then come back here.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label
        htmlFor="retailer-picker"
        className="flex items-center gap-1.5 text-sm font-medium"
      >
        <Store className="size-3.5 text-muted-foreground" />
        Upload for retailer
      </label>
      <select
        id="retailer-picker"
        className="h-10 w-full rounded-lg border bg-background px-3 text-sm shadow-sm outline-none transition focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => {
          const id = e.target.value || null;
          const retailer = id ? retailers.find((r) => r.id === id) ?? null : null;
          onChange(id, retailer);
        }}
      >
        <option value="">Select a retailer…</option>
        {retailers.map((r) => (
          <option key={r.id} value={r.id}>
            {r.businessName || "(unnamed)"}
            {r.category ? ` — ${r.category}` : ""}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">
        {retailers.length} verified retailer{retailers.length === 1 ? "" : "s"}{" "}
        available. Only verified retailers can receive catalog uploads.
      </p>
    </div>
  );
}
