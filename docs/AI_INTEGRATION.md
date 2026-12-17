# AI Integration — Bechedaw Assistant (`api/`)

This document specifies **Challenge 1: AI-Powered Shopping Assistant** using the **Google Gemini API**.

---

## 1. Purpose & Capabilities

**Bechedaw Assistant** helps users:
- Discover real, currently available listings from natural-language queries (e.g., *"I need a used iPhone under 30,000 BDT in Dhaka"*).
- Understand product conditions (`new`, `like-new`, `used`, `refurbished`), pricing, and categories.
- Get answers to FAQs about buying, selling, seller verification, Stripe payments, and reviews.

---

## 2. Architecture & Security Rules

```mermaid
sequenceDiagram
    participant User as User (web/)
    participant API as api/ (/api/ai/chat)
    participant DB as MongoDB
    participant Gemini as Google Gemini API

    User->>API: POST /api/ai/chat { message, history }
    API->>DB: Query active listings & active categories (safe fields only)
    API->>API: Strip PII (no seller email, phone, password, address)
    API->>Gemini: System instructions + safe catalog context + user message
    Gemini-->>API: Grounded recommendation & explanation
    API-->>User: { reply, recommendedListings }
```

### Mandatory Security Requirements
1. **Backend-Only API Key:** `GEMINI_API_KEY` must be stored exclusively in `api/` environment variables and never exposed to `web/`.
2. **All Calls Proxied Through Backend:** `web/` never calls Gemini directly.
3. **Safe Data Exposure Only:** Only public listing fields (`_id`, `title`, `description`, `price`, `condition`, `location`, `category`, `images[0]`) and active category names are passed to Gemini. Never include user emails, passwords, phone numbers, addresses, or internal admin data.

---

## 3. Anti-Hallucination & Grounding Rules

- The Gemini system prompt must explicitly instruct the model:
  - **Only** recommend listings present in the provided MongoDB catalog context.
  - **Never** invent listing titles, prices, IDs, or availability.
  - If no matching listings exist in the database, state that clearly and suggest adjusting filters or browsing categories.
- Return structured listing references alongside the text reply so `web/` can render clickable listing cards linking to `/listings/[id]`.

---

## 4. Error Handling

- Wrap Gemini API calls in `try/catch` with a timeout.
- On API failure or rate-limit errors, return a clean, user-friendly error response (`503` / `500`) so the frontend chat widget displays a graceful fallback message without crashing.
