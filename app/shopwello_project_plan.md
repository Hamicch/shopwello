# ShopWello Lite — Project Plan

**Date:** April 2026  
**Prepared for:** Internal & Confidential  

---

## What We’re Building

**ShopWello Lite** is a **chat-first** conversational commerce MVP for **Abuja, Nigeria**: one Next.js frontend, a **Python API** for business logic, **Supabase Auth** + **Postgres (pgvector)** as the system of record, and **Paystack** for payments.

### Platform Structure

**Three sides, three interfaces:**

- **Buyers** — Chat-first shopping; AI surfaces internal catalog only (no external marketplace results in Lite).
- **Retailers** — Dashboard for catalog (CSV), orders, basic visibility.
- **Operations (Admin)** — Retailer verification, orders, basic ops.

---

## Lite MVP Architecture (authoritative)

| Layer | Choice |
|--------|--------|
| Frontend | Next.js 16+, Tailwind, Base UI / shadcn patterns |
| Auth | **Supabase Auth** (JWT for API calls; not Clerk) |
| Application API | **Python** (FastAPI): chat, catalog, checkout/orders, payments, embeddings, retailer/admin ops |
| Database | **Postgres + pgvector** (Supabase-hosted) |
| Object storage | S3-compatible (e.g. Supabase Storage, R2) — retailer docs / product images |
| LLM | OpenAI (e.g. `gpt-4o-mini` chat, `text-embedding-3-small` embeddings) |
| Payments | Paystack |
| Email (phase) | Resend |

```mermaid
flowchart LR
  Next[Next.js]
  Py[Python API]
  PG[(Postgres + pgvector)]
  Next -->|"Bearer JWT"| Py
  Py --> PG
```

---

## Geography & Scope

- **Abuja FCT** — zone-based delivery fees and ranking (same-zone proximity after best-seller sort).
- **Internal catalog only** — SerpAPI / Google Shopping fallback is **out of Lite MVP** (optional later phase).
- **Retailers never surfaced to buyers** — brand is ShopWello only.

---

## MVP Features (Lite)

### 1. Conversational AI Chat

- Full-screen chat; clarifying questions where needed.
- Semantic retrieval via **pgvector** + metadata filters (stock, zone, category, price).
- Product cards (no retailer identity).

### 2. Semantic Product Search (RAG)

- Embeddings stored in Postgres; `match_products()` for retrieval + ranking rules in schema docs.

### 3. Cart & Checkout

- Session cart on client; **stock reserved at checkout** (not on add-to-cart).
- Multi-retailer carts split into **per-retailer orders** server-side.

### 4. Payments

- Paystack inline + webhook to confirm payment and advance order state.

### 5. Retailer & Admin (core)

- Retailer onboarding tracked in [`tasks/progress.md`](../tasks/progress.md).
- **Catalog upload is admin-operated in Lite MVP.** Retailers email a CSV to
  ops; admin uploads it on their behalf with the retailer ID bound
  server-side. Products appear on the retailer's dashboard as a **read-only**
  stock listing with a "Request update" affordance. Rationale: concierge
  onboarding keeps data quality tight, keeps the bug surface small during
  the testing window, and means every quality issue hits the dev team
  directly instead of the retailer needing to self-report.
- Admin verification and order oversight.

---

## Deferred / Phase 2+

- **Retailer self-serve product upload** — same data model, new retailer-facing entry point. Unlock when (a) CSV format has stabilised, (b) retailer count passes ~30 and concierge becomes a bottleneck.
- Product variants (size / color) — MVP ships flat, one SKU per row.
- External product fallback (SerpAPI).
- Full escrow automation, weekly payouts, advanced POD/bank flows.
- Cross-sell rules, demand analytics depth.
- pg_cron jobs in production (auto-cancel, auto-confirm) — design exists in schema references; enable when ops-ready.

---

## Key Design Decisions

### AI Behavior

- Conversational; database-backed product results only (no fabricated listings).
- Rank: best seller → zone proximity → similarity (see DB function).

### Branding

- Retailer identity hidden on buyer-facing surfaces.

### Money

- Amounts in **kobo** in APIs and DB; display with `formatNaira()`.

---

## Implementation Tracking

Use **[`tasks/progress.md`](../tasks/progress.md)** as the live checklist (Python modules, DB, frontend wiring).

---

## Success Criteria (Lite)

- Authenticated buyer can chat, see real catalog results, add to cart, checkout, and pay (test mode acceptable).
- Retailer can onboard and manage catalog; admin can verify.
- No retailer branding exposed to buyers.

---

## Summary

ShopWello Lite is a **single-Postgres**, **Python-backed**, **Supabase-authenticated** path to a shippable MVP with **semantic search** without Pinecone, aligned to the vector architecture doc with **Supabase Auth** substituted for Clerk.
