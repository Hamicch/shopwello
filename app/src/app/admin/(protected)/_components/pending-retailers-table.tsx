"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import {
  getAdminPendingRetailers,
  rejectAdminRetailer,
  verifyAdminRetailer,
  type AdminRetailer,
  PythonApiError,
} from "@/lib/api/python";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; retailers: AdminRetailer[] };

type PendingAction = {
  retailerId: string;
  kind: "verify" | "reject";
};

async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export function PendingRetailersTable() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [rejectFor, setRejectFor] = useState<AdminRetailer | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchList = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const token = await getAccessToken();
      if (!token) {
        setState({ kind: "error", message: "Your session has expired. Sign in again." });
        return;
      }
      const { retailers } = await getAdminPendingRetailers(token);
      setState({ kind: "ready", retailers });
    } catch (e) {
      const message =
        e instanceof PythonApiError ? e.detail : "Failed to load pending retailers.";
      setState({ kind: "error", message });
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  const removeRow = useCallback((retailerId: string) => {
    setState((prev) =>
      prev.kind === "ready"
        ? { kind: "ready", retailers: prev.retailers.filter((r) => r.id !== retailerId) }
        : prev
    );
  }, []);

  const handleVerify = useCallback(
    async (retailer: AdminRetailer) => {
      setActionError(null);
      setPending({ retailerId: retailer.id, kind: "verify" });
      try {
        const token = await getAccessToken();
        if (!token) throw new PythonApiError(401, "Session expired. Sign in again.");
        await verifyAdminRetailer(token, retailer.id);
        removeRow(retailer.id);
      } catch (e) {
        setActionError(
          e instanceof PythonApiError ? e.detail : "Failed to approve retailer."
        );
      } finally {
        setPending(null);
      }
    },
    [removeRow]
  );

  const handleReject = useCallback(async () => {
    if (!rejectFor) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setActionError("Please provide a reason.");
      return;
    }
    setActionError(null);
    setPending({ retailerId: rejectFor.id, kind: "reject" });
    try {
      const token = await getAccessToken();
      if (!token) throw new PythonApiError(401, "Session expired. Sign in again.");
      await rejectAdminRetailer(token, rejectFor.id, reason);
      removeRow(rejectFor.id);
      setRejectFor(null);
      setRejectReason("");
    } catch (e) {
      setActionError(
        e instanceof PythonApiError ? e.detail : "Failed to reject retailer."
      );
    } finally {
      setPending(null);
    }
  }, [rejectFor, rejectReason, removeRow]);

  const content = useMemo(() => {
    if (state.kind === "loading") {
      return (
        <div className="flex items-center gap-2 rounded-xl border bg-muted/30 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading pending applications…
        </div>
      );
    }
    if (state.kind === "error") {
      return (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          <span>{state.message}</span>
          <Button variant="outline" size="sm" onClick={fetchList}>
            Retry
          </Button>
        </div>
      );
    }
    if (state.retailers.length === 0) {
      return (
        <div className="rounded-xl border bg-muted/30 p-10 text-center text-sm text-muted-foreground">
          No pending applications. You&apos;re all caught up.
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
              <th className="px-4 py-3 font-medium">Submitted</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.retailers.map((r) => {
              const isBusy = pending?.retailerId === r.id;
              return (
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
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => {
                          setActionError(null);
                          setRejectFor(r);
                          setRejectReason("");
                        }}
                      >
                        <XCircle className="mr-1.5 size-3.5" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleVerify(r)}
                      >
                        {isBusy && pending?.kind === "verify" ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-1.5 size-3.5" />
                        )}
                        Approve
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }, [state, pending, fetchList, handleVerify]);

  return (
    <>
      {actionError && (
        <div className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {actionError}
        </div>
      )}
      {content}

      <Dialog
        open={rejectFor !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRejectFor(null);
            setRejectReason("");
            setActionError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject application</DialogTitle>
            <DialogDescription>
              {rejectFor?.businessName
                ? `Let ${rejectFor.businessName} know what needs to change.`
                : "Let the retailer know what needs to change."}
            </DialogDescription>
          </DialogHeader>

          <textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="E.g. CAC number does not match registered business name."
            className="w-full rounded-lg border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20"
            disabled={pending?.kind === "reject"}
          />

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectFor(null);
                setRejectReason("");
                setActionError(null);
              }}
              disabled={pending?.kind === "reject"}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={pending?.kind === "reject" || !rejectReason.trim()}
            >
              {pending?.kind === "reject" ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Rejecting…
                </>
              ) : (
                "Reject application"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
