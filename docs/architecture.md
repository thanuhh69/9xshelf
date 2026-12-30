# 9X Shelf Architecture Overview

## Phases
1. **Foundation:** React + Vite + Tailwind + Three.js/R3F frontend, FastAPI + SQLAlchemy + Alembic backend, design tokens, brand identity, health endpoint.
2. **Storefront:** Homepage, shared 3D book engine, 3D Hero, interactive Search shelf animation, Explore catalog, Book Details, Concept Preview (with dev-only launch book sample data), and public/legal pages.
3. **Authentication:** Firebase Authentication (Google + Email/Password + password reset) with FastAPI Firebase Admin token verification and PostgreSQL user records.
4. **Database & Admin:** Full PostgreSQL schema + Alembic migrations, first-admin provisioning, Admin Panel CRUD for books, concepts, chapters, preview PDFs, categories, authors, customers; live storefront API integration removing dev sample data.
5. **Orders & Direct UPI:** Server-side price snapshot order creation, UPI checkout (QR, UPI ID, deep link), UTR + optional screenshot submission, manual admin verification, single-transaction idempotent approval + library entitlement creation.
6. **Customer Dashboard & Library:** Animated stats, 3D Library bookshelf from real entitlements, orders, payments, wishlist, profile, bookmarks.
7. **PDF Reader:** PDF.js reader with short-lived signed URLs, page navigation, zoom, fullscreen, bookmarks, progress tracking, download.
8. **Email & Polish:** Resend transactional emails, error/empty states, performance & accessibility hardening.
9. **Testing & Deployment:** Pytest + Playwright full coverage, Vercel/Render/Supabase deployment runbook.
