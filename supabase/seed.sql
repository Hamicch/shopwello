-- Run after migrations (SQL editor or `supabase db reset` pipeline).
-- Idempotent: safe to re-run; inserts only the rows that are missing.
-- Delivery zones + platform settings.

INSERT INTO delivery_zones (id, name, areas, base_fee, adjacent_fee, cross_fee) VALUES
  ('a0000001-0000-4000-8000-000000000001', 'Kubwa', ARRAY['Kubwa', 'Bwari', 'Dutse'], 150000, 250000, 400000),
  ('a0000001-0000-4000-8000-000000000002', 'Gwarinpa', ARRAY['Gwarinpa', 'Life Camp', 'Kado', 'Dawaki'], 150000, 250000, 400000),
  ('a0000001-0000-4000-8000-000000000003', 'Wuse Area', ARRAY['Wuse 1', 'Wuse 2', 'Wuse 3', 'Wuse 4', 'Wuse 5', 'Wuse 6', 'Wuse 7', 'Jabi', 'Utako', 'Maitama', 'Garki', 'Central Area', 'Asokoro'], 150000, 250000, 400000)
ON CONFLICT (id) DO NOTHING;

INSERT INTO platform_settings (key, value) VALUES
  ('default_commission_rate', '"0.10"'),
  ('acceptance_window_hours', '"4"'),
  ('auto_confirm_hours',      '"48"'),
  ('pod_first_time_cap',      '"1500000"'),
  ('pod_returning_cap',       '"5000000"')
ON CONFLICT (key) DO NOTHING;
