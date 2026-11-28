# ShopWello MVP — Progress Tracker

> Single source of truth. Update as features are completed.  
> Status: `✅ done` | `🚧 partial/mock` | `⬜ not started`

**Architecture:** Next.js frontend + **Python (FastAPI) API** + Supabase Auth + Postgres/pgvector.  
**Auth:** Supabase JWT on API calls (not Clerk). See [`app/shopwello_project_plan.md`](../app/shopwello_project_plan.md).

---

## 0. Python backend & ops

| Item | Status | Notes |
|---|---|---|
| `backend/` FastAPI app, `requirements.txt`, `README.md` | ✅ | Health + authenticated `/v1/me` |
| Env: `DATABASE_URL`, `OPENAI_API_KEY`, `PAYSTACK_SECRET_KEY`, `CORS_ORIGINS` | ✅ | Optional: `SUPABASE_URL` if `DATABASE_URL` is pooler-only (JWKS) |
| `SUPABASE_JWT_SECRET` | 🚧 | Only for **legacy HS256** user tokens; omit if using asymmetric keys only |
| Supabase JWT verification (**ES256/RS256 via JWKS** + **HS256** fallback) | ✅ | `auth/v1/.well-known/jwks.json`; `SUPABASE_URL` or `db.<ref>.supabase.co` in `DATABASE_URL` |
| CORS for `NEXT_PUBLIC_APP_URL` | ✅ | |
| Docker Compose wiring (API + Web) | ✅ | Web container gets build args; for active dev run Next.js on host with `npm run dev` |

---

## 1. Foundation

| Item | Status | Notes |
|---|---|---|
| Next.js 16 + Tailwind v4 + Base UI setup | ✅ | |
| Supabase client (browser + server) + `updateSession` helper [`src/lib/supabase/middleware.ts`](../app/src/lib/supabase/middleware.ts) | ✅ | |
| Design tokens + component system | ✅ | |
| Fonts (Poppins / Sora) | ✅ | |
| Route protection ([`src/proxy.ts`](../app/src/proxy.ts)) | ✅ | Next 16 `proxy` convention (no separate `middleware.ts`). Strict role isolation: buyer / retailer / admin mutually exclusive on protected prefixes |
| SQL migrations in repo [`supabase/migrations/`](../supabase/migrations/) | ✅ | Apply via Supabase CLI / Dashboard |
| Seed data (zones, platform_settings) [`supabase/seed.sql`](../supabase/seed.sql) | ✅ | Idempotent (`ON CONFLICT DO NOTHING`); applied to hosted DB |
| Vercel + Python host deploy | ⬜ | |

---

## 2. Auth

| Item | Status | Notes |
|---|---|---|
| Buyer signup (`/signup`) | ✅ | API upserts `profiles` + `buyers`; duplicate-email anti-enumeration → 409; failed setup rolls back auth user; role mirrored to `app_metadata` |
| Login (`/login`) | ✅ | Role-aware default redirect (buyer → `/chat`, retailer → `/retailer`, admin → `/admin`); `?redirect=` override respected |
| Auth callback `/auth/callback` | ✅ | |
| Retailer application (`/retailer/signup`) | ✅ | Upserts `retailers` + idempotent `retailer_applications`; role mirrored to `app_metadata` |
| Retailer login redirect | ✅ | `LoginForm` routes by resolved role; `resolveUserRole()` reads `app_metadata.role` first, `user_metadata.role` fallback |
| Retailer — document upload (CAC + ID) | ⬜ | Storage; post-MVP |
| Retailer — selfie / bank details | ⬜ | Post-MVP |
| Retailer status page (`/retailer/status`) | ✅ | 4-step timeline + rejection reason card |
| Admin bootstrap | ✅ | `app/scripts/promote-to-admin.mjs` sets `app_metadata.role = 'admin'` + `profiles.role = 'admin'` |

---

## 3. AI Chat (Python `/v1/chat`)

| Item | Status | Notes |
|---|---|---|
| Chat UI (`/chat`) wired to Python | 🚧 | Requires login + `NEXT_PUBLIC_PYTHON_API_URL` |
| Intent + filter extraction (OpenAI) | ✅ | `backend` chat module |
| Query embedding + `match_products()` | ✅ | |
| Clarifying flow / fallback without filters | ✅ | |
| Streaming response | ⬜ | Optional |
| DB sessions (`chat_sessions` / `chat_messages`) | ⬜ | |
| Pidgin / metadata logging / demand signals | ⬜ | |
| External SerpAPI fallback | ⬜ | **Out of Lite MVP** |

---

## 4. Product catalog & embeddings (Python)

**MVP scope decision (2026-04):** retailers do NOT upload products themselves.
Admin receives a CSV from the retailer and uploads it on their behalf with
the retailer ID bound server-side. Retailer-facing product UI is read-only
with a "Request update" affordance. Self-serve retailer upload is deferred
to Phase 2 once we have a consistent CSV format and fewer catalog-quality
surprises.

| Item | Status | Notes |
|---|---|---|
| `match_products()` in DB | ✅ | Migration |
| `POST /v1/embeddings/products/{id}` (single) | ✅ | Retailer/admin |
| **Admin CSV upload for retailer products** | ✅ | Parser + atomic upsert + best-effort batch embed (section 9) |
| Real product data | 🚧 | Unblocked — now just needs real retailer CSVs routed through admin |
| Product cards from API shapes | 🚧 | Chat returns cards |

---

## 5. Cart & checkout & orders (Python)

| Item | Status | Notes |
|---|---|---|
| Cart (Zustand) | ✅ | |
| `POST /v1/checkout/orders` — split by retailer, `reserve_stock` | ✅ | |
| Paystack initialize `POST /v1/payments/initialize` | 🚧 | Needs live keys |
| `POST /v1/webhooks/paystack` | 🚧 | HMAC verify |
| Bank transfer / POD | ⬜ | Phase 2 |

---

## 6. Escrow & payouts

| Item | Status | Notes |
|---|---|---|
| End-to-end escrow | ⬜ | Post–Lite |

---

## 7. Order tracking

| Item | Status | Notes |
|---|---|---|
| `/track` pages | 🚧 | Wire `GET /v1/orders/{id}` when needed |

---

## 8. Retailer dashboard (Python `/v1/retailers/*`)

| Item | Status | Notes |
|---|---|---|
| `/retailer` dashboard home | ✅ | KYC badge, application progress, placeholder cards |
| `/retailer/status` (application timeline + rejection reason) | ✅ | |
| `/retailer/products` (read-only list + Request update) | ✅ | `GET /v1/retailers/me/products` + mailto-based request flow |
| Retailer self-serve upload | ⬜ | **Deferred to Phase 2** (see section 4 scope note) |
| Orders accept/reject/ship | 🚧 | Stub endpoints in backend |

---

## 9. Admin (Python `/v1/admin/*`)

| Item | Status | Notes |
|---|---|---|
| Admin console layout + route group guard | ✅ | `/admin/(protected)` |
| Retailer queue (`GET /v1/admin/retailers/pending`) | ✅ | |
| Atomic verify + reject-with-reason (CTE; `retailers` + `retailer_applications` updated together) | ✅ | |
| `/admin/retailers/[id]` detail view | ⬜ | Backend has `GET /v1/admin/retailers/{id}`; UI not built |
| `/admin/retailers/[id]/products` list + CSV upload | ✅ | Upload form + help banner + per-line error rendering |
| `GET /v1/admin/retailers/verified` (catalog-management entrypoint) | ✅ | Powers "Manage catalogs" section on admin dashboard |
| `GET /v1/admin/retailers/{id}/products` | ✅ | Admin-view of a retailer's full catalog (active + inactive) |
| `POST /v1/admin/retailers/{id}/products/upload` (CSV, atomic, embed) | ✅ | Validates atomically, upserts on `(retailer_id, sku)`, best-effort batch embedding |
| Orders / payouts | ⬜ | |

---

## 10. Notifications (Resend)

| Item | Status | Notes |
|---|---|---|
| Transactional emails | ⬜ | |

---

## 11. API surface

Next.js hosts **auth** routes under [`app/src/app/api/v1/auth/`](../app/src/app/api/v1/auth/).  
**Business APIs** are on the Python service (prefix `/v1/`).

| Route | Purpose |
|--------|---------|
| `GET /health` | Liveness |
| `GET /v1/me` | JWT check |
| `POST /v1/chat` | Chat + RAG |
| `POST /v1/embeddings/products/{id}` | Reindex product |
| `GET /v1/catalog/products/{id}` | Product detail |
| `POST /v1/checkout/orders` | Create orders + reserve stock |
| `POST /v1/payments/initialize` | Paystack |
| `POST /v1/webhooks/paystack` | Webhook |
| `GET /v1/retailers/me` | Retailer profile |
| `GET /v1/retailers/me/products` | Retailer's own products (read-only) |
| `GET /v1/admin/retailers/pending` | Admin queue |
| `GET /v1/admin/retailers/verified` | Verified retailers (catalog-upload entrypoint) |
| `GET /v1/admin/retailers/{id}` | Retailer detail |
| `POST /v1/admin/retailers/{id}/verify` | Approve KYC |
| `POST /v1/admin/retailers/{id}/reject` | Reject KYC with reason |
| `GET /v1/admin/retailers/{id}/products` | List products for retailer |
| `POST /v1/admin/retailers/{id}/products/upload` | CSV upload (admin-on-behalf-of-retailer) |

---

## MVP critical path

```
Migrations + seed → Python API (chat + checkout) → Admin CSV upload
→ Paystack webhook → Retailer accepts/ships → emails (later)
```

**Blocking:**

1. Apply DB migrations + seed on **hosted** Supabase (done) ✅
2. Run Python API with secrets (`DATABASE_URL`, OpenAI; JWKS URL derived or set `SUPABASE_URL`) ✅
3. `NEXT_PUBLIC_PYTHON_API_URL` in Next.js ✅
4. Admin CSV upload + real retailer data (in progress)
5. Paystack keys for real money flow

**Doc hygiene:** JWT + proxy/middleware reality checked 2026-04; admin CSV scope decision added 2026-04. Update rows as features ship.
