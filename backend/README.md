# ShopWello — Python API

FastAPI service powering chat (RAG), catalog, checkout, Paystack payments, embeddings, and admin/retailer operations.

---

## Stack

- **Python 3.12**, **FastAPI**, **uvicorn**
- **psycopg3** with `AsyncConnectionPool` (long-lived pool, not per-request)
- **OpenAI** — `gpt-4o-mini` for chat intent extraction, `text-embedding-3-small` for product embeddings
- **Paystack** — inline checkout initialisation + HMAC webhook verification
- **Supabase Auth** — JWT verified via JWKS (ES256/RS256) with HS256 fallback

---

## Local setup

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in values — see table below
```

Run the API:

```bash
uvicorn shopwello.main:app --reload --host 0.0.0.0 --port 8000
```

- `GET /health` — liveness, no auth required
- `GET /v1/me` — requires `Authorization: Bearer <supabase_access_token>`

---

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | ✅ | **Use the Supabase Session pooler URL** (IPv4). Dashboard → Settings → Database → Session pooler. Format: `postgresql://postgres.<ref>:<pw>@aws-1-<region>.pooler.supabase.com:5432/postgres` |
| `SUPABASE_URL` | ✅ | `https://<ref>.supabase.co` — required when `DATABASE_URL` is a pooler URL (backend can't derive it from the hostname) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Dashboard → Settings → API → `service_role` key. Used by admin operations that bypass RLS |
| `SUPABASE_JWT_SECRET` | ⚠️ | Dashboard → Settings → API → JWT Secret. Only needed for legacy HS256 tokens; omit if all tokens are ES256 |
| `OPENAI_API_KEY` | ✅ | Used by `/v1/chat` and `/v1/embeddings/*` |
| `PAYSTACK_SECRET_KEY` | ✅ (payments) | Paystack dashboard → secret key. Required to initialize payments and verify webhooks |
| `CORS_ORIGINS` | ✅ | Comma-separated allowed origins. Dev: `http://localhost:3000`. Prod: your Vercel URL |

> **Pooler note:** The direct Supabase host (`db.<ref>.supabase.co`) is IPv6-only and unreachable from Docker Desktop on macOS and some cloud hosts. Always use the Session pooler URL. If your project is on `aws-1-eu-west-1`, the host is `aws-1-eu-west-1.pooler.supabase.com` — note the generation prefix (`aws-1` not `aws-0`).

---

## API routes

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | None | Liveness check |
| `GET` | `/v1/me` | Bearer JWT | JWT verification check |
| `POST` | `/v1/chat` | Bearer JWT | Chat + RAG product search |
| `GET` | `/v1/catalog/zones` | Bearer JWT | Delivery zones |
| `GET` | `/v1/catalog/products/{id}` | Bearer JWT | Product detail |
| `POST` | `/v1/embeddings/products/{id}` | Bearer JWT (admin/retailer) | Re-embed a product |
| `POST` | `/v1/checkout/orders` | Bearer JWT | Create orders + reserve stock |
| `POST` | `/v1/payments/initialize` | Bearer JWT | Paystack payment init |
| `POST` | `/v1/webhooks/paystack` | HMAC signature | Paystack webhook |
| `GET` | `/v1/retailers/me` | Bearer JWT (retailer) | Retailer profile |
| `GET` | `/v1/retailers/me/products` | Bearer JWT (retailer) | Read-only product catalog |
| `GET` | `/v1/retailers/orders` | Bearer JWT (retailer) | Retailer order list |
| `GET` | `/v1/admin/retailers/pending` | Bearer JWT (admin) | KYC queue |
| `GET` | `/v1/admin/retailers/verified` | Bearer JWT (admin) | Verified retailers |
| `GET` | `/v1/admin/retailers/{id}` | Bearer JWT (admin) | Retailer detail |
| `POST` | `/v1/admin/retailers/{id}/verify` | Bearer JWT (admin) | Approve KYC |
| `POST` | `/v1/admin/retailers/{id}/reject` | Bearer JWT (admin) | Reject KYC with reason |
| `GET` | `/v1/admin/retailers/{id}/products` | Bearer JWT (admin) | Retailer catalog view |
| `POST` | `/v1/admin/retailers/{id}/products/upload` | Bearer JWT (admin) | CSV upload (on retailer's behalf) |

---

## Database

Apply migrations in order, then run the seed:

```bash
# Via Supabase CLI (from repo root)
supabase db push
supabase db seed

# Or manually — paste each file from supabase/migrations/ into the SQL editor in order,
# then run supabase/seed.sql
```

### Verify DB connectivity

```bash
python scripts/verify_match_products.py
```

Checks that the `match_products` pgvector function exists and is callable. Does not require OpenAI.

---

## Docker

### Local (Docker Compose — recommended)

From the repo root:

```bash
cp .env.example .env   # fill in values
docker compose up --build
```

### Standalone

```bash
docker build -f backend/Dockerfile -t shopwello-api ./backend
docker run --rm -p 8000:8000 --env-file backend/.env shopwello-api
```

---

## Deployment (Railway)

Railway detects the `Dockerfile` and `railway.toml` automatically.

1. In Railway → New Project → Deploy from GitHub repo
2. Set **Root Directory** to `backend`
3. Add environment variables in Railway → Variables (see table above)
4. Railway assigns a `$PORT` at runtime — the Dockerfile and `railway.toml` handle this automatically
5. After deploy, check **Settings → Networking → Generate Domain** for your public URL
6. Update `CORS_ORIGINS` in Railway Variables to your Vercel frontend URL and redeploy

**Smoke test after deploy:**

```bash
curl https://<your-railway-url>/health
# → {"status":"ok"}

curl https://<your-railway-url>/v1/me
# → 401 Unauthorized  (correct — no JWT provided)
```

---

## CSV upload format

Admin uploads product CSVs on behalf of retailers. Required columns:

| Column | Type | Notes |
|---|---|---|
| `title` | string | Max 200 chars |
| `price_kobo` | integer | Price in kobo (₦1 = 100 kobo). Min: 100 (₦1). Max: 100,000,000 (₦1M) |
| `stock_qty` | integer | ≥ 0 |

Optional columns: `description`, `image_url`, `category`, `sku`, `is_active` (default `true`).

Rows are upserted on `(retailer_id, sku)` when `sku` is present; otherwise inserted fresh. The upload response includes per-row errors and warnings so the admin can correct the CSV without re-uploading clean rows.
