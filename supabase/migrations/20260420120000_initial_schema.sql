-- ShopWello initial schema: extensions, tables, RLS, pgvector search helpers
-- Apply with Supabase CLI: supabase db push (or run in SQL editor)

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Note: lives in `public` (not `auth`) because hosted Supabase restricts
-- CREATE in the auth schema to supabase_auth_admin. SECURITY DEFINER so the
-- function runs with the definer's privileges regardless of caller role.
CREATE OR REPLACE FUNCTION public.user_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claims json;
  raw text;
BEGIN
  BEGIN
    raw := nullif(trim(current_setting('request.jwt.claims', true)), '');
    IF raw IS NULL THEN
      RETURN 'anon';
    END IF;
    claims := raw::json;
  EXCEPTION WHEN OTHERS THEN
    RETURN 'anon';
  END;
  RETURN coalesce(claims->>'user_role', claims->>'role', 'anon');
END;
$$;

GRANT EXECUTE ON FUNCTION public.user_role() TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('buyer', 'retailer', 'admin')),
  full_name text NOT NULL DEFAULT '',
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  areas text[] NOT NULL DEFAULT '{}',
  base_fee integer NOT NULL,
  adjacent_fee integer NOT NULL,
  cross_fee integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.buyers (
  id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  phone text,
  default_address text,
  zone_id uuid REFERENCES public.delivery_zones (id),
  pod_order_count integer NOT NULL DEFAULT 0,
  blacklisted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.retailers (
  id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  business_name text NOT NULL DEFAULT '',
  business_address text,
  business_description text,
  zone_id uuid REFERENCES public.delivery_zones (id),
  category text NOT NULL DEFAULT '',
  cac_number text,
  kyc_status text NOT NULL DEFAULT 'pending_review'
    CHECK (kyc_status IN ('pending_review', 'verified', 'rejected', 'suspended')),
  bank_name text,
  account_number text,
  account_name text,
  commission_rate numeric(6, 4) NOT NULL DEFAULT 0.10,
  verified_at timestamptz,
  suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.retailer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid NOT NULL REFERENCES public.retailers (id) ON DELETE CASCADE,
  step_completed integer NOT NULL DEFAULT 1,
  business_details jsonb,
  documents jsonb,
  bank_details jsonb,
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'submitted', 'approved', 'rejected')),
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid NOT NULL REFERENCES public.retailers (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL,
  price integer NOT NULL,
  stock_count integer NOT NULL DEFAULT 0,
  low_stock_threshold integer NOT NULL DEFAULT 5,
  condition text NOT NULL DEFAULT 'new' CHECK (condition = 'new'),
  image_url text NOT NULL DEFAULT '',
  embedding vector(1536),
  order_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  buyer_id uuid NOT NULL REFERENCES public.buyers (id),
  retailer_id uuid NOT NULL REFERENCES public.retailers (id),
  zone_id uuid REFERENCES public.delivery_zones (id),
  status text NOT NULL DEFAULT 'created',
  payment_method text NOT NULL DEFAULT 'paystack',
  payment_status text NOT NULL DEFAULT 'pending',
  paystack_reference text,
  delivery_address text NOT NULL DEFAULT '',
  delivery_phone text NOT NULL DEFAULT '',
  delivery_name text NOT NULL DEFAULT '',
  delivery_fee integer NOT NULL DEFAULT 0,
  subtotal integer NOT NULL DEFAULT 0,
  commission_amount integer NOT NULL DEFAULT 0,
  total integer NOT NULL DEFAULT 0,
  delivery_note text,
  confirmation_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  confirmed_at timestamptz,
  auto_confirmed boolean NOT NULL DEFAULT false,
  cancelled_at timestamptz,
  cancellation_reason text
);

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products (id),
  title text NOT NULL,
  price_at_purchase integer NOT NULL,
  quantity integer NOT NULL,
  subtotal integer NOT NULL
);

CREATE TABLE public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid NOT NULL REFERENCES public.retailers (id),
  order_id uuid NOT NULL REFERENCES public.orders (id),
  amount integer NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  bank_reference text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid REFERENCES public.buyers (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.chat_sessions (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.demand_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query text NOT NULL,
  source text NOT NULL,
  category_guess text,
  session_id uuid REFERENCES public.chat_sessions (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.platform_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
-- Safety-net trigger. The app-level signup route also upserts profiles via
-- the admin client, so this trigger is redundant in the happy path. We make
-- it idempotent and swallow errors so no failure here can ever block
-- auth.users inserts (which would cascade into "Database error saving new
-- user" responses from GoTrue).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r text;
BEGIN
  r := COALESCE(NEW.raw_user_meta_data->>'role', NEW.raw_user_meta_data->>'user_role', 'buyer');
  IF r NOT IN ('buyer', 'retailer', 'admin') THEN
    r := 'buyer';
  END IF;
  BEGIN
    INSERT INTO public.profiles (id, role, full_name, phone)
    VALUES (
      NEW.id,
      r,
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      NEW.raw_user_meta_data->>'phone'
    )
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    -- Never let a trigger error break signup; app layer will recover.
    RAISE WARNING 'handle_new_user: profile upsert failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER set_retailer_applications_updated_at
  BEFORE UPDATE ON public.retailer_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_chat_sessions_updated_at
  BEFORE UPDATE ON public.chat_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX products_retailer_active_idx ON public.products (retailer_id, is_active);
CREATE INDEX products_category_idx ON public.products (category);
CREATE INDEX orders_buyer_created_idx ON public.orders (buyer_id, created_at DESC);
CREATE INDEX orders_retailer_status_idx ON public.orders (retailer_id, status);
CREATE INDEX order_items_order_id_idx ON public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1000;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN 'SW-' || nextval('order_number_seq')::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.match_products(
  query_embedding vector(1536),
  buyer_zone_id uuid DEFAULT NULL,
  filter_category text DEFAULT NULL,
  filter_price_min integer DEFAULT NULL,
  filter_price_max integer DEFAULT NULL,
  match_threshold float DEFAULT 0.3,
  match_count int DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  title text,
  description text,
  category text,
  price integer,
  stock_count integer,
  image_url text,
  order_count integer,
  retailer_zone_id uuid,
  similarity float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.title,
    p.description,
    p.category,
    p.price,
    p.stock_count,
    p.image_url,
    p.order_count,
    r.zone_id AS retailer_zone_id,
    (1 - (p.embedding <=> query_embedding))::float AS similarity
  FROM public.products p
  JOIN public.retailers r ON r.id = p.retailer_id
  WHERE p.is_active = true
    AND p.stock_count > 0
    AND p.embedding IS NOT NULL
    AND r.kyc_status = 'verified'
    AND r.suspended = false
    AND (1 - (p.embedding <=> query_embedding)) > match_threshold
    AND (filter_category IS NULL OR p.category = filter_category)
    AND (filter_price_min IS NULL OR p.price >= filter_price_min)
    AND (filter_price_max IS NULL OR p.price <= filter_price_max)
  ORDER BY
    CASE WHEN r.zone_id IS NOT DISTINCT FROM buyer_zone_id THEN 0 ELSE 1 END,
    p.order_count DESC,
    similarity DESC
  LIMIT match_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_stock(p_product_id uuid, p_quantity integer)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  rows_affected integer;
BEGIN
  UPDATE public.products
  SET stock_count = stock_count - p_quantity,
      updated_at = now()
  WHERE id = p_product_id
    AND stock_count >= p_quantity
    AND is_active = true;
  GET DIAGNOSTICS rows_affected = ROW_COUNT;
  RETURN rows_affected > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_stock(p_product_id uuid, p_quantity integer)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.products
  SET stock_count = stock_count + p_quantity,
      updated_at = now()
  WHERE id = p_product_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retailers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retailer_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL USING (public.user_role() = 'admin');

-- buyers
CREATE POLICY buyers_own ON public.buyers FOR SELECT USING (auth.uid() = id);
CREATE POLICY buyers_update_own ON public.buyers FOR UPDATE USING (auth.uid() = id);
CREATE POLICY buyers_admin ON public.buyers FOR ALL USING (public.user_role() = 'admin');

-- retailers
CREATE POLICY retailers_select_own ON public.retailers FOR SELECT USING (auth.uid() = id);
CREATE POLICY retailers_update_own ON public.retailers FOR UPDATE USING (auth.uid() = id);
CREATE POLICY retailers_insert_own ON public.retailers FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY retailers_admin ON public.retailers FOR ALL USING (public.user_role() = 'admin');

-- retailer_applications
CREATE POLICY retailer_apps_own ON public.retailer_applications FOR ALL
  USING (retailer_id = auth.uid()) WITH CHECK (retailer_id = auth.uid());
CREATE POLICY retailer_apps_admin ON public.retailer_applications FOR ALL USING (public.user_role() = 'admin');

-- products
CREATE POLICY products_read_active ON public.products FOR SELECT USING (is_active = true);
CREATE POLICY products_insert_own ON public.products FOR INSERT WITH CHECK (auth.uid() = retailer_id);
CREATE POLICY products_update_own ON public.products FOR UPDATE USING (auth.uid() = retailer_id);
CREATE POLICY products_delete_own ON public.products FOR DELETE USING (auth.uid() = retailer_id);
CREATE POLICY products_admin ON public.products FOR ALL USING (public.user_role() = 'admin');

-- zones: readable by authenticated users
CREATE POLICY delivery_zones_read ON public.delivery_zones FOR SELECT TO authenticated USING (true);

-- orders
CREATE POLICY orders_buyer_read ON public.orders FOR SELECT USING (auth.uid() = buyer_id);
CREATE POLICY orders_retailer_read ON public.orders FOR SELECT USING (auth.uid() = retailer_id);
CREATE POLICY orders_buyer_insert ON public.orders FOR INSERT WITH CHECK (auth.uid() = buyer_id);
CREATE POLICY orders_retailer_update ON public.orders FOR UPDATE USING (auth.uid() = retailer_id);
CREATE POLICY orders_admin ON public.orders FOR ALL USING (public.user_role() = 'admin');

-- order_items
CREATE POLICY order_items_select ON public.order_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND (o.buyer_id = auth.uid() OR o.retailer_id = auth.uid())
  ));
CREATE POLICY order_items_insert ON public.order_items FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id AND o.buyer_id = auth.uid()
  ));
CREATE POLICY order_items_admin ON public.order_items FOR ALL USING (public.user_role() = 'admin');

-- payouts
CREATE POLICY payouts_retailer ON public.payouts FOR SELECT USING (auth.uid() = retailer_id);
CREATE POLICY payouts_admin ON public.payouts FOR ALL USING (public.user_role() = 'admin');

-- chat
CREATE POLICY chat_sessions_read ON public.chat_sessions FOR SELECT
  USING (buyer_id IS NULL OR buyer_id = auth.uid());
CREATE POLICY chat_sessions_insert ON public.chat_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY chat_messages_read ON public.chat_messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chat_sessions s
    WHERE s.id = chat_messages.session_id
      AND (s.buyer_id IS NULL OR s.buyer_id = auth.uid())
  ));
CREATE POLICY chat_messages_insert ON public.chat_messages FOR INSERT WITH CHECK (true);

-- demand_signals: admin only + insert for service (handled via backend)
CREATE POLICY demand_admin ON public.demand_signals FOR ALL USING (public.user_role() = 'admin');

-- platform_settings
CREATE POLICY platform_read ON public.platform_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY platform_admin ON public.platform_settings FOR ALL USING (public.user_role() = 'admin');
