# 9X Shelf — by Quantum9X

**Discover. Read. Grow.**

9X Shelf is a premium 3D digital e-book marketplace built by Quantum9X for engineering students, college students, graduates, freshers, and self-learners across India.

## Architecture & Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui patterns, React Router, TanStack Query, React Hook Form, Zod, Lucide React
- **3D & Motion:** Three.js, React Three Fiber, Drei, GSAP, Framer Motion, Lenis
- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, Firebase Admin SDK
- **Auth:** Firebase Authentication (Google + Email/Password)
- **Database & Storage:** PostgreSQL (Supabase-hosted) & Supabase Storage (private bucket for full PDFs & payment screenshots, public bucket for covers & preview PDFs)
- **Email:** Resend
- **Payments:** Direct UPI with manual UTR verification and transaction-safe entitlement granting

## Project Structure

```text
9x-shelf/
├── frontend/          # React + TypeScript + Vite + R3F storefront, dashboard, reader, admin
├── backend/           # FastAPI + SQLAlchemy + Alembic + Pytest API server
├── docs/              # Architecture, API, and deployment guides
├── .gitignore
└── README.md
```

## Quick Start

### 1. Frontend
```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

### 2. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 3. Health Check
Visit `http://localhost:8000/api/v1/health` to verify backend status.

## Security Principles
- Never commit `.env` or Firebase service account credentials.
- Original e-book PDFs are stored strictly in a private bucket and served only via short-lived signed URLs after server-side entitlement verification.
- Prices, roles, and payment approvals are always enforced server-side.
