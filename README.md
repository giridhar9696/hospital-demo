# Nivara Hospital — Website, Patient Portal & Admin Console

A multi-specialty hospital web platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **GSAP + Lenis**, **Border Beam**, **Recharts**, **Supabase PostgreSQL / Auth / Storage (RLS)**, and **Razorpay Test Mode** server-side payment verification.

## Folder Structure

```text
nivara/
├── public/
│   ├── images/                # Local architectural & doctor portrait photography
│   └── logo/                  # nivara-logo.svg (exact folded N-cross brand mark)
├── supabase/
│   ├── migrations/            # 001_initial_schema.sql (18 tables + RLS + atomic booking RPC)
│   └── seed.sql               # Initial seed data for Supabase
├── src/
│   ├── app/                   # Next.js App Router entrypoints (thin route wiring)
│   │   ├── (public)/          # Public website routes
│   │   ├── (auth)/            # Login, register & password recovery routes
│   │   ├── patient/           # Authenticated patient portal routes
│   │   ├── admin/             # Authenticated hospital admin console routes
│   │   ├── api/               # REST API route handlers (delegating to @/backend)
│   │   ├── icon.svg           # Browser tab favicon
│   │   ├── layout.tsx         # Root layout
│   │   ├── robots.ts          # Robots policy
│   │   └── sitemap.ts         # Dynamic sitemap
│   ├── frontend/              # All UI components & styling (@/frontend/*)
│   │   ├── components/        # admin, appointments, common, doctors, homepage, navigation, packages, patient
│   │   └── styles/            # globals.css
│   ├── backend/               # All server logic, data, auth & integrations (@/backend/*)
│   │   ├── auth/              # session.ts (Supabase Auth + HMAC session fallback)
│   │   ├── data/              # store.ts, seed.ts
│   │   ├── payments/          # razorpay.ts (order creation + signature/webhook verification)
│   │   ├── supabase/          # client.ts, server.ts
│   │   └── validations/       # index.ts (Zod schemas)
│   ├── lib/
│   │   └── utils.ts           # Shared pure formatters (cn, formatINR, formatDate, slugify)
│   └── types/
│       └── index.ts           # Shared TypeScript interfaces
├── .env.example
├── package.json
└── tsconfig.json
```

> **Note:** Next.js App Router requires `src/app/` to hold route files (`page.tsx`, `layout.tsx`, `api/**/route.ts`) for routing and Vercel deployment compatibility. All presentation modules live cleanly under `src/frontend/` and all backend logic lives under `src/backend/`.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Visit `/login` and use the **Quick Portal Access** buttons (**Patient Portal** or **Admin Console**) to explore the authenticated workspaces.

## Production Configuration (Supabase & Razorpay)

1. Copy `.env.example` to `.env.local` and fill in your credentials.
2. Run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in the Supabase SQL Editor.
3. Run [`supabase/seed.sql`](supabase/seed.sql) for initial records.
4. Configure Razorpay webhooks pointing to `/api/webhooks/razorpay` for `payment.captured` and `payment.failed`.

## Deployment

Push to GitHub and deploy directly on **Vercel** with the environment variables from `.env.example`.
