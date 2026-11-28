-- ============================================================================
-- Admin-operated CSV catalog upload (Lite MVP)
-- ============================================================================
--
-- Context: in Lite MVP retailers do NOT self-serve product uploads. Admin
-- receives a CSV from the retailer, uploads it via
-- `POST /v1/admin/retailers/{id}/products/upload`, and the backend binds
-- `retailer_id` server-side (never trusted from the file) so admin can't
-- accidentally attach products to the wrong retailer by editing a column.
--
-- This migration:
--   1. Adds audit columns so we can always answer "who put this row here
--      and when?" — useful during the testing window when the dev team owns
--      catalog quality.
--   2. Adds a `sku` column + partial unique index on `(retailer_id, sku)`.
--      That lets admin re-upload a retailer's full CSV and have existing
--      rows upsert by SKU instead of duplicating. Partial index (WHERE
--      sku IS NOT NULL) so rows without a SKU are still allowed — uniqueness
--      only kicks in when the retailer supplies an identifier.
--   3. Adds a `products_read_own` RLS policy so a retailer can see *all*
--      their products (including ones admin has deactivated), not just the
--      ones currently marked `is_active = true`. Buyers still only see
--      active products via the existing `products_read_active` policy.
-- ---------------------------------------------------------------------------

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'admin_csv'
    CHECK (source IN ('admin_csv', 'retailer_self_serve', 'seed', 'api')),
  ADD COLUMN IF NOT EXISTS uploaded_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS uploaded_at timestamptz;

-- Partial unique index: uniqueness only applies to rows that have a SKU.
-- Rows without a SKU are always insert-only (admin can deactivate old
-- copies manually when the retailer reorganises their catalog).
CREATE UNIQUE INDEX IF NOT EXISTS products_retailer_sku_unique
  ON public.products (retailer_id, sku)
  WHERE sku IS NOT NULL;

-- Retailer SELECT policy: own products regardless of `is_active`. The
-- existing `products_read_active` policy stays — RLS ORs permissive
-- policies, so buyers keep their "active only" view.
DROP POLICY IF EXISTS products_read_own ON public.products;
CREATE POLICY products_read_own ON public.products
  FOR SELECT
  USING (auth.uid() = retailer_id);
