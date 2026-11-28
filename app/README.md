# ShopWello — Next.js Frontend

Next.js 16 App Router frontend for ShopWello. Handles buyer chat, cart + checkout, retailer dashboard, and admin console. Business logic lives in the Python API (`backend/`).

---

## Stack

- **Next.js 16** — App Router, Server Components, `proxy.ts` route protection
- **Tailwind CSS v4** + **shadcn/ui** — design system
- **Supabase Auth** — browser + server clients, session refresh via `src/lib/supabase/`
- **Zustand** — client-side cart store
- **Python API** — all business calls proxied via `src/lib/api/python.ts`

---

## Local setup

```bash
cd app
cp .env.example .env.local   # or .env — see variable list below
npm install
npm run dev                  # http://localhost:3000
```

### Required environment variables

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → anon key |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` in dev; your Vercel URL in prod |
| `NEXT_PUBLIC_PYTHON_API_URL` | `http://localhost:8000` in dev; Railway URL in prod |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Paystack dashboard → public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → service_role (server-only) |

---

## Project structure

```
src/
├── app/
│   ├── (public)/              # Landing page
│   ├── chat/                  # Buyer chat interface
│   ├── cart/                  # Cart page
│   ├── checkout/              # Checkout + Paystack
│   ├── track/                 # Order tracking
│   ├── signup/                # Buyer signup
│   ├── login/
│   ├── admin/
│   │   └── (protected)/       # Admin console (role-gated)
│   │       ├── page.tsx       # Dashboard
│   │       ├── products/upload/  # CSV upload with retailer picker
│   │       └── retailers/[id]/products/  # Per-retailer catalog view
│   ├── retailer/
│   │   ├── signup/            # Retailer onboarding (public)
│   │   └── (protected)/       # Retailer console (role-gated)
│   │       ├── page.tsx       # Dashboard
│   │       ├── status/        # Application timeline
│   │       └── products/      # Read-only catalog
│   └── api/v1/auth/           # Auth routes (signup, login, logout, callback)
├── components/
│   ├── chat/                  # ChatContainer, ProductCard
│   ├── cart/                  # CartDrawer, CartItem
│   └── ui/                    # shadcn components
├── lib/
│   ├── supabase/              # browser.ts, server.ts, middleware.ts
│   ├── auth/                  # resolveUserRole
│   └── api/
│       ├── python.ts          # Typed client for the FastAPI backend
│       └── client.ts          # Supabase-aware auth helper
└── stores/
    └── cart.ts                # Zustand cart store
```

---

## Route protection

`src/proxy.ts` runs on every request (Next.js 16 `proxy` convention):

- Unauthenticated users on protected paths → redirected to `/login?redirect=<path>`
- Role mismatch → redirected to the user's own home (`/chat`, `/retailer`, or `/admin`)
- `/retailer/signup` is a public escape hatch inside the otherwise-protected `/retailer` prefix

---

## Admin bootstrap

To promote a user to admin after signup:

```bash
node scripts/promote-to-admin.mjs user@example.com
```

Requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

---

## Deployment (Vercel)

1. Import the repo into Vercel; set **Root Directory** to `app/`
2. Vercel auto-detects Next.js — no extra framework config needed
3. Add all `NEXT_PUBLIC_*` variables and `SUPABASE_SERVICE_ROLE_KEY` in Vercel → Settings → Environment Variables
4. Set `NEXT_PUBLIC_APP_URL` to your Vercel production URL
5. Set `NEXT_PUBLIC_PYTHON_API_URL` to your Railway API URL

After deploy, update Supabase → Authentication → URL Configuration:
- **Site URL**: your Vercel production URL
- **Redirect URLs**: `https://<your-project>.vercel.app/auth/callback`, `https://*.vercel.app/auth/callback`

---

## Docker (local full-stack)

The frontend has a standalone Docker image for use with `docker-compose.yml` at the repo root. `NEXT_PUBLIC_*` vars are baked in at build time via `ARG`:

```bash
# From repo root
docker compose up --build
```

For active development, run Next.js on the host (`npm run dev`) and only run the API in Docker:

```bash
docker compose up api
npm run dev
```
