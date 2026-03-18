# ShopWello Project Plan

**Date:** Feb 2025  
**Prepared for:** Internal & Confidential  

---

## What We’re Building

**ShopWello** is an AI-powered conversational commerce platform for Abuja, Nigeria.

### Platform Structure

**Three sides, three interfaces:**

- **Buyers**
  - Chat interface where users describe what they need (English or Pidgin)
  - AI finds matching products from verified local sellers

- **Retailers**
  - Dashboard to manage inventory
  - Receive orders
  - Track payouts

- **Operations (Admin)**
  - Verify retailers
  - Manage orders
  - Process payouts
  - Monitor platform health

---

## Tech Stack

### Frontend
- Next.js 14
- Tailwind CSS
- shadcn/ui

### Backend & Database
- Supabase (PostgreSQL)
- Auth
- Edge Functions
- Realtime
- Storage

### AI
- OpenAI GPT-4o mini (chat)
- OpenAI text-embedding-3-small (embeddings)

### Search
- pgvector (vector search in Postgres)

### Payments
- Paystack (inline checkout)
- Bank transfer
- Pay-on-delivery

### Notifications
- Resend (email)

### Hosting
- Vercel

---

## Launch Geography

**Three zones in Abuja FCT**

- Wuse Area
- Gwarinpa
- Central Area

---

## MVP Features (Final Scope)

### 1. Conversational AI Chat
- Full-screen chat
- Users describe needs in natural language
- AI asks clarifying questions
- Results shown as product cards

### 2. Semantic Product Search (RAG)
- Vector-based search
- Understands intent (not just keywords)
- Ranked by:
  - Best seller first
  - Then proximity

### 3. Product Cards
- Image
- Price (₦)
- Stock status
- Best-seller badge
- Delivery estimate
- Retailer identity hidden

### 4. Checkout & Payments
- In-chat checkout flow:
  - Zone → Address → Phone → Payment
- Payment methods:
  - Paystack
  - Bank transfer
  - Pay on delivery (capped)

### 5. Escrow System
- Platform holds funds
- Released after delivery confirmation
- Auto-confirm after 24 hours
- Weekly retailer payouts

### 6. Retailer Dashboard
- Inventory management
- Order management (accept/reject/ship)
- Payout tracking

### 7. Retailer Onboarding
- Signup flow:
  - Business info
  - Document upload (CAC + ID)
  - Selfie verification
  - Bank details
- Manual admin approval

### 8. Admin Panel
- Retailer verification queue
- Order management
- Payout processing
- Product moderation
- Demand insights

### 9. Delivery Zone System
- Zone-based delivery fees
- Same-zone prioritized

### 10. External Product Fallback
- If no match:
  - Query Google Shopping (SerpAPI)
  - Show labeled external results
- Log unmet demand

### 11. Order Lifecycle & Emails
- Status updates:
  - Confirmed
  - Shipped
  - Delivered
  - Refunded
- Email notifications via Resend

### 12. Low Stock Notifications
- Automated alerts to retailers

### 13. Cross-Sell Logic
- Rule-based recommendations
- Accessories & complementary items

---

## Key Design Decisions

### AI Behavior
- Conversational, not transactional
- Always asks clarifying questions first
- Matches user language style
- No hallucinations (DB-only responses)

### Product Rules
- Only real products in DB
- Real price + stock required
- Only **new** products allowed

### Branding
- Retailer identity hidden
- ShopWello is the brand

### Ranking Logic
1. Best seller
2. Same-zone proximity

### Payments
- Escrow-based system
- Retailers must honor listed prices

---

## Build Timeline

### Phase 1: Foundation & Architecture (Week 1)

**Focus:**
- Project setup
- Database schema
- AI configuration

---

### Phase 2: Core Product Build (Weeks 2–3)

#### Week 1: Buyer Experience
- Chat UI
- API chat pipeline
- Product cards
- Cart system

#### Week 2: Checkout & Payments
- Checkout flow
- Order API
- Paystack integration
- Email notifications

#### Week 3: Retailer Dashboard
- Auth system
- Product CRUD
- Realtime updates

---

### Phase 3: Testing & Pilot (Weeks 4–5)

- Retailer onboarding
- Admin panel
- Order management
- Moderation tools

---

## Success Criteria

- Full buyer journey works end-to-end
- Retailers can manage products and orders
- Fast product search results
- No retailer identity exposure

---

## Summary

ShopWello is a **chat-first commerce platform** focused on:

- Local commerce
- Trust (escrow + verification)
- Speed (zone-based logistics)
- Simplicity (AI conversation UX)
