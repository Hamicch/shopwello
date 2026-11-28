# Review notes — concierge MVP product catalog

Scope of this change: wire up the Lite-MVP concierge flow where admins
upload product CSVs on behalf of verified retailers, and retailers see a
read-only view of their catalog. No retailer self-serve upload.

## What shipped

### Database
- `supabase/migrations/20260421000000_admin_csv_upload.sql`
  - Adds `sku`, `source`, `uploaded_by`, `uploaded_at` to `public.products`.
  - Adds partial unique index `products_retailer_sku_unique`
    (`retailer_id, sku WHERE sku IS NOT NULL`) for CSV upsert.
  - Adds `products_read_own` RLS policy so retailers can see inactive rows
    in their own catalog (prior policy was active-only, which hid
    admin-disabled products from the retailer UI).
- Applied to the hosted Supabase instance; idempotent re-application is
  safe (DROP POLICY IF EXISTS + IF NOT EXISTS / ADD COLUMN IF NOT EXISTS).

### Backend (FastAPI)
- New module `backend/shopwello/catalog_csv.py`
  - Pure parsing/validation — no DB, no I/O. All errors collected with
    1-indexed line numbers so the admin UI can render per-row feedback.
  - Atomic: any row-level error rejects the whole batch.
  - Caps: 500 rows per upload, 5MB file, price bounds, length bounds,
    intra-file SKU uniqueness.
- `backend/shopwello/routers/admin.py`
  - `GET /v1/admin/retailers/verified` — dashboard entrypoint
    (excludes suspended storefronts).
  - `GET /v1/admin/retailers/{id}/products` — admin view, includes
    inactive rows, cap 500.
  - `POST /v1/admin/retailers/{id}/products/upload` — multipart CSV
    upload. Flow:
      1. `_require_admin` + retailer existence check.
      2. Byte cap BEFORE decode (protects RAM).
      3. `parse_products_csv` (atomic validate).
      4. Single DB transaction, ON CONFLICT upsert keyed on
         `(retailer_id, sku)`; SKU-less rows insert-only. `xmax = 0`
         trick distinguishes inserted vs updated rows.
      5. Best-effort batch embedding via `_maybe_embed_rows` — failure
         is logged but never fails the upload (the rows are already
         persisted). `text-embedding-3-small`, single batched call.
  - Returns `{inserted, updated, embedded, warnings}` summary; 422 on
    validation failure with structured `{message, errors[], warnings[]}`.
- `backend/shopwello/routers/retailers.py`
  - `_require_retailer` gate + `GET /v1/retailers/me/products`
    (includes inactive; cap 500).

### Frontend (Next 16)
- `app/src/lib/api/python.ts`
  - `PythonApiError` now carries `body: unknown` so consumers can narrow
    on structured error payloads (used by the CSV error panel).
  - `pythonFetchMultipart` — multipart helper that explicitly does NOT
    set `Content-Type` so `fetch` generates the boundary.
  - Product + admin-retailer API wrappers with exported result types.
- Admin
  - `/admin` page now has two sections: pending applications (existing)
    and a new "Manage catalogs" section listing verified retailers with
    a deep link to the upload page.
  - `/admin/retailers/[id]/products` — context banner, CSV header help,
    upload button, structured success/error banners with per-line
    errors, scrollable catalog table.
- Retailer
  - `/retailer/products` — read-only list, stats chips, per-row and
    general "Request update" dialog that drafts a mailto to
    `support@shopwello.com`.
  - Retailer dashboard `Products` card now links to `/retailer/products`
    (no more "coming soon").

## Things worth a careful look

1. **RLS vs service-role upload.** The admin upload route runs on the
   FastAPI backend which uses `DATABASE_URL` (superuser-like), so RLS
   doesn't gate inserts. That's intentional — the check is instead the
   `_require_admin` JWT gate + the explicit retailer existence check.
   Worth confirming this matches how the rest of admin routes behave.
2. **Best-effort embeddings.** If OpenAI is misconfigured or rate-
   limits, the CSV still commits and the row is searchable via metadata
   only until reindexed. Error is logged, not surfaced to the admin.
   Open question: should the success banner expose
   `embedded < inserted+updated` as a warning so admins re-run?
3. **Mailto-based "Request update".** Chosen because we don't yet have
   an in-app support ticket pipeline. The support email is a constant
   at the top of `retailer-products-list.tsx` — probably the next
   refactor is to move that to an env var / runtime config.
4. **`setState`-in-effect lint.** Two files carry a targeted
   `eslint-disable-next-line react-hooks/set-state-in-effect` on the
   mount-load `useEffect`. Rationale inline in each comment: the first
   `setState` fires only after `await`, so this is load-on-mount, which
   React docs explicitly call out as a valid use of effects. The
   pre-existing `PendingRetailersTable` uses the same pattern without a
   disable (the rule overfires inconsistently); worth a conversation
   about whether to rule this out project-wide via config.
5. **`xmax = 0` trick.** Used to distinguish inserted vs updated rows
   in the upsert without a second query. Safe under `READ COMMITTED`,
   but worth a skim if we ever move to a different isolation level.
6. **Retailer ID = auth user ID.** The retailer `id` column equals the
   auth user's `sub`. `/v1/retailers/me/products` relies on this.
   Stated in the schema but easy to miss.

## What I did NOT do (intentional)

- Retailer self-serve CSV upload (deferred to Phase 2 per the project
  plan).
- A variants table. Flat catalog for now — extras in `image_urls`
  beyond the first are parsed but not persisted, reserved for a future
  images migration.
- A real support-ticket system. Mailto is the MVP.
- Pagination on the products list (cap is 500 — plenty for Lite MVP).
- In-app toast notifications. Sonner is installed but the Toaster is
  not mounted anywhere; inline banners match the existing admin UI
  pattern (`PendingRetailersTable`).

## Verification

- `cd app && npx tsc --noEmit` — clean.
- `cd app && npx eslint` — no new errors (3 pre-existing warnings on
  untouched files).
- `docker compose up -d --build api` — API boots clean; OpenAPI exposes
  all new routes.
- Smoke: unauth'd `curl http://localhost:8000/v1/admin/retailers/verified`
  returns 401 as expected.

## Files changed / added

### Added
- `supabase/migrations/20260421000000_admin_csv_upload.sql`
- `backend/shopwello/catalog_csv.py`
- `app/src/app/admin/(protected)/_components/verified-retailers-table.tsx`
- `app/src/app/admin/(protected)/retailers/[id]/products/page.tsx`
- `app/src/app/admin/(protected)/retailers/[id]/products/_components/retailer-products-view.tsx`
- `app/src/app/retailer/(protected)/products/page.tsx`
- `app/src/app/retailer/(protected)/products/_components/retailer-products-list.tsx`
- `tasks/codex-review-admin-csv-upload.md` (this file)

### Modified
- `backend/shopwello/routers/admin.py`
- `backend/shopwello/routers/retailers.py`
- `app/src/lib/api/python.ts`
- `app/src/app/admin/(protected)/page.tsx`
- `app/src/app/retailer/(protected)/page.tsx`
- `tasks/progress.md`
- `app/shopwello_project_plan.md` (earlier in the session; scope note)
