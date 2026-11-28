# API v1 — Build Todo

## Phase 1 — Shared utilities (do first)
- [x] `src/lib/api/response.ts` — `ok()` and `err()` helpers
- [x] `src/lib/api/auth.ts` — `getUser()` and `requireRole()` helpers

## Phase 2 — Auth routes (current focus)
- [x] `POST /api/v1/auth/signup`
- [x] `POST /api/v1/auth/retailer-signup`
- [x] `POST /api/v1/auth/login`
- [x] `POST /api/v1/auth/logout`

## Phase 3 — Product & order routes
- [ ] `POST /api/v1/products`
- [ ] `PATCH /api/v1/products/[id]`
- [ ] `POST /api/v1/products/embed`
- [ ] `POST /api/v1/orders`
- [ ] `POST+PATCH /api/v1/retailer/documents`
- [ ] `POST /api/webhook/paystack`

## Phase 4 — Chat/RAG (LAST — confirm with user before starting)
- [ ] `POST /api/v1/chat`
- [ ] Install `openai` package

## Verification
- [x] `npx tsc --noEmit` — zero errors
- [ ] Test auth routes (signup, login, logout)
- [x] Confirm forms wired to new API routes
