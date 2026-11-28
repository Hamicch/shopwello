# ShopWello

Chat-first conversational commerce for Abuja, Nigeria.

Buyers describe what they need in plain language. The AI surfaces matching products from a curated retailer catalog, handles the cart, and processes payment via Paystack — all under the ShopWello brand (retailers are never exposed to buyers).

---

## Architecture

```
┌─────────────────────┐       Bearer JWT       ┌──────────────────────┐
│   Next.js 16 (app/) │ ─────────────────────► │ FastAPI (backend/)   │
│   Vercel            │                         │ Railway              │
└─────────────────────┘                         └──────────┬───────────┘
                                                           │ psycopg3
                                                           ▼
                                                ┌──────────────────────┐
                                                │ Supabase Postgres    │
                                                │ + pgvector           │
                                                │ + Supabase Auth      │
                                                └──────────────────────┘
```

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, Tailwind v4, shadcn/ui |
| Auth | Supabase Auth — JWT passed to Python API as `Bearer` token |
| API | Python 3.12, FastAPI, uvicorn, psycopg3 (async pool) |
| Database | Postgres + pgvector (Supabase-hosted, eu-west-1) |
| AI | OpenAI `gpt-4o-mini` (chat) + `text-embedding-3-small` (RAG) |
| Payments | Paystack inline checkout + webhook |
| Hosting | Vercel (frontend) + Railway (backend) |

---

## Repository layout

```
shopwello/
├── app/                  # Next.js 16 frontend
│   ├── src/
│   │   ├── app/          # App Router pages + API routes (auth only)
│   │   ├── components/   # Shared UI components
│   │   ├── lib/          # Supabase clients, API helpers, utils
│   │   └── stores/       # Zustand stores (cart)
│   ├── public/
│   ├── .env.example
│   └── README.md
├── backend/              # FastAPI Python API
│   ├── shopwello/
│   │   ├── routers/      # chat, catalog, checkout, payments, admin, retailers
│   │   ├── main.py
│   │   └── catalog_csv.py
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── railway.toml
│   ├── .env.example
│   └── README.md
├── supabase/
│   ├── migrations/       # SQL migrations (apply via Supabase CLI or dashboard)
│   └── seed.sql          # Zones + platform settings
├── tasks/
│   └── progress.md       # Feature checklist
├── docker-compose.yml    # Local full-stack dev
├── .env.example          # Root env template (Docker Compose)
└── README.md             # This file
```

---

## Three user roles

| Role | Entry point | What they can do |
|---|---|---|
| **Buyer** | `/signup` → `/chat` | Chat-based product discovery, cart, checkout, order tracking |
| **Retailer** | `/retailer/signup` → `/retailer` | View their catalog (read-only), track orders |
| **Admin** | Promoted via script → `/admin` | Verify retailers, upload product CSVs on retailer's behalf, oversee orders |

Role isolation is strict — each role can only access its own protected URL prefix. Cross-role navigation is redirected to the role's home page.

---

## Local development

### Prerequisites

- Node.js 22+
- Python 3.12+
- Docker Desktop (for the full-stack compose option)

### Option A — Docker Compose (recommended for full-stack)

```bash
cp .env.example .env          # fill in your Supabase + OpenAI values
docker compose up --build
```

- Frontend: http://localhost:3000
- API: http://localhost:8000
- Health: http://localhost:8000/health

### Option B — Run services separately

**Frontend:**
```bash
cd app
cp .env.example .env.local    # fill in values
npm install
npm run dev                   # http://localhost:3000
```

**Backend:**
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # fill in values
uvicorn shopwello.main:app --reload --host 0.0.0.0 --port 8000
```

---

## Environment variables

Copy `.env.example` → `.env` at the repo root (used by Docker Compose).  
Each service also has its own `.env.example` — see [`app/README.md`](app/README.md) and [`backend/README.md`](backend/README.md).

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | Backend | Supabase Session pooler URL (IPv4). Settings → Database → Session pooler |
| `SUPABASE_URL` | Backend | `https://<ref>.supabase.co` — required when using pooler URL |
| `SUPABASE_JWT_SECRET` | Backend | Settings → API → JWT Secret (HS256 fallback) |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend + Frontend | Settings → API → service_role key |
| `OPENAI_API_KEY` | Backend | Chat + embedding generation |
| `PAYSTACK_SECRET_KEY` | Backend | Webhook HMAC verification + payment init |
| `PAYSTACK_PUBLIC_KEY` | Backend | (stored for reference) |
| `NEXT_PUBLIC_SUPABASE_URL` | Frontend | Public — baked into client bundle |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend | Public — baked into client bundle |
| `NEXT_PUBLIC_APP_URL` | Frontend | Your deployment URL, e.g. `https://shopwello.vercel.app` |
| `NEXT_PUBLIC_PYTHON_API_URL` | Frontend | Your Railway URL, e.g. `https://shopwello-api.up.railway.app` |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Frontend | Public Paystack key |
| `CORS_ORIGINS` | Backend | Comma-separated allowed origins. In prod: your Vercel URL |

---

## Database

Migrations live in `supabase/migrations/`. Apply them in order via the Supabase CLI or the dashboard SQL editor:

```bash
# Supabase CLI (from repo root)
supabase db push

# Or manually — paste each migration file into the SQL editor in order
```

Then seed zones and platform settings:

```bash
# Supabase CLI
supabase db seed

# Or manually — run supabase/seed.sql in the SQL editor
```

---

## Deployment

| Service | Platform | Config |
|---|---|---|
| Frontend | [Vercel](https://vercel.com) | Root dir: `app/` — no extra config needed |
| Backend | [Railway](https://railway.app) | Root dir: `backend/` — Dockerfile + `railway.toml` |

See [`backend/README.md`](backend/README.md) for Railway-specific setup.

---

## Admin bootstrap

To promote an existing user to admin:

```bash
cd app
node scripts/promote-to-admin.mjs user@example.com
```

Requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `app/.env.local`.

---

## Feature status

See [`tasks/progress.md`](tasks/progress.md) for the live checklist.
