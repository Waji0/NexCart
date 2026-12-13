# NexCart

**NexCart** is a next-generation, type-safe, AI-enhanced e-commerce platform built around the modern TanStack ecosystem.

## Tech Stack

- **Framework & Routing:** TanStack Start, TanStack Router, React 19, Vite, Nitro
- **State & Data:** TanStack Query, TanStack Form, TanStack Store, Zod
- **Database & Vector Search:** PostgreSQL 16 (`pgvector`), Drizzle ORM, Redis
- **Styling:** Tailwind CSS v4, ShadCN UI / Radix UI, Lucide React
- **Monorepo:** pnpm workspaces + Turborepo + strict TypeScript

## Monorepo Layout

```text
nexcart/
├── apps/
│   └── web/            # @nexcart/web — TanStack Start storefront & admin
├── packages/
│   ├── core/           # @nexcart/core — Zod env validation, roles, currency, shared utils
│   ├── db/             # @nexcart/db — Drizzle ORM schema, migrations, seed
│   ├── ui/             # @nexcart/ui — Shared UI primitives & cn() utility
│   ├── ai/             # @nexcart/ai — AI assistant, RAG, embeddings (Phase 7)
│   └── email/          # @nexcart/email — React Email templates (Phase 3)
├── docker/             # Local PostgreSQL (pgvector) + Redis compose stack
└── docs/               # Architecture documentation
```

## Local Development

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in any required secrets:

```bash
cp .env.example .env
```

### 3. Start PostgreSQL (`pgvector`) & Redis

```bash
pnpm docker:up
```

### 4. Push schema & seed database

```bash
pnpm db:push
pnpm db:seed
```

### 5. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Useful Commands

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Run all apps in development mode via Turborepo |
| `pnpm build` | Build all packages and apps |
| `pnpm typecheck` | Run TypeScript typechecking across the monorepo |
| `pnpm lint` | Run ESLint across the monorepo |
| `pnpm test` | Run Vitest unit tests across workspace packages |
| `pnpm --filter @nexcart/web test:e2e` | Run Playwright end-to-end smoke tests |
| `pnpm format` | Format code with Prettier |
| `pnpm generate-routes` | Regenerate TanStack Router `routeTree.gen.ts` |
| `pnpm db:generate` | Generate Drizzle SQL migrations |
| `pnpm db:migrate` | Apply Drizzle SQL migrations |
| `pnpm db:push` | Push schema directly to local Postgres |
| `pnpm db:seed` | Seed initial roles, shipping methods, categories, and sample product |
| `pnpm db:studio` | Open Drizzle Studio |

## Phased Delivery Roadmap

- **Phase 0:** Architecture, Monorepo, Drizzle Schema, Docker Setup *(Done)*
- **Phase 1:** Design System (ShadCN/Radix), Theme, Better Auth & RBAC *(Done)*
- **Phase 2:** Product Catalog MVP, Variants, SEO, Markdown *(Done)*
- **Phase 3:** Cart, Checkout, Stripe Payments & Webhooks, Resend Emails *(Done)*
- **Phase 4:** User Accounts, Address Book, Order History, Wishlist, Reviews *(Done)*
- **Phase 5:** Faceted Search, TanStack Pacer & Highlight, Virtualization *(Done)*
- **Phase 6:** Admin Dashboard (TanStack Table, Charts, Hotkeys, Audit Logs) *(Done)*
- **Phase 7:** AI Shopping Assistant (TanStack AI Streaming), RAG, Semantic Search, AI Admin Insights *(Done)*
- **Phase 8:** Production Hardening (Redis Rate Limiting & Caching, Postgres FTS, R2 Presigned Uploads, Vitest, Playwright E2E, Health/Sitemap/JSON-LD, Dockerfile & CI) *(Done)*
