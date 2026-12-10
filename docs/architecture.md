# NexCart Architecture

## High-Level System Architecture

```mermaid
flowchart TB
    Browser["Browser (React 19 + TanStack Router/Query/Store/Form)"]
    Start["@nexcart/web (TanStack Start + Nitro SSR & Server Functions)"]
    Core["@nexcart/core (Zod Env, Roles, Utilities)"]
    UI["@nexcart/ui (ShadCN / Radix / Tailwind v4)"]
    DBPkg["@nexcart/db (Drizzle ORM)"]
    AIPkg["@nexcart/ai (RAG, Embeddings, Tools)"]
    EmailPkg["@nexcart/email (React Email + Resend)"]

    PG[("PostgreSQL 16 + pgvector")]
    Redis[("Redis 7 (Cache & Rate Limits)")]
    Stripe["Stripe Payments & Webhooks"]
    LLM["OpenAI / Anthropic LLM"]

    Browser <--> Start
    Start --> Core
    Start --> UI
    Start --> DBPkg
    Start --> AIPkg
    Start --> EmailPkg
    DBPkg --> PG
    Start --> Redis
    Start --> Stripe
    AIPkg --> LLM
    AIPkg --> DBPkg
```

## Database Domain Groups (`@nexcart/db`)

1. **Auth & Identity (`schema/auth.ts`)**: `users`, `sessions`, `accounts`, `verifications`, `roles`, `user_roles`, `addresses` (Better Auth compatible).
2. **Catalog & Inventory (`schema/catalog.ts`)**: `categories`, `products`, `product_images`, `product_variants`, `inventory_records`, `collections`, `collection_products`.
3. **Cart, Checkout & Orders (`schema/commerce.ts`)**: `carts`, `cart_items`, `shipping_methods`, `coupons`, `coupon_redemptions`, `orders`, `order_items`, `order_events`, `payments`, `refunds`, `shipments`.
4. **Engagement & CMS (`schema/engagement.ts`)**: `wishlists`, `wishlist_items`, `reviews`, `review_images`, `content_pages`, `banners`, `faqs`.
5. **Search & AI (`schema/ai.ts`)**: `search_events`, `product_embeddings` (`pgvector` 1536-dim), `ai_chat_sessions`, `ai_chat_messages`, `ai_product_index_jobs`.
6. **Operations (`schema/ops.ts`)**: `audit_logs`, `notifications`, `feature_flags`.
