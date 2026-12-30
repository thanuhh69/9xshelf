# 9X Shelf by Quantum9X — Production Deployment & Operations Runbook

## 1. Supabase Setup (PostgreSQL + Storage)
1. Create a Supabase project in the Mumbai (`ap-south-1`) region for lowest latency across India.
2. Copy the PostgreSQL connection string (`postgresql+psycopg://postgres:<password>@db.<ref>.supabase.co:5432/postgres?sslmode=require`) into backend `DATABASE_URL`.
3. Create two Supabase Storage buckets:
   - **`9xshelf-private` (Private bucket — NO public access):** Stores original full e-book PDFs and customer UPI payment screenshots. Accessed exclusively through backend-generated short-lived signed URLs after entitlement/admin checks.
   - **`9xshelf-public` (Public bucket):** Stores book cover images and dedicated public preview PDFs.
4. Copy `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into the backend environment ONLY (never expose the service role key in any `VITE_*` variable).

## 2. Firebase Authentication Setup
1. Create a Firebase project and enable **Email/Password** and **Google** sign-in providers.
2. Under **Authentication → Settings → Authorized domains**, add your production Vercel domain (e.g., `9xshelf.quantum9x.com`) and localhost for development.
3. Copy web app keys into Vercel (`frontend/.env`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_API_BASE_URL=https://api.9xshelf.quantum9x.com/api/v1`
4. Generate a Firebase Admin SDK Service Account key and set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` on Render.

## 3. Resend Email Setup
1. Verify your sending domain in Resend (SPF/DKIM DNS records).
2. Set `RESEND_API_KEY` and `EMAIL_FROM="9X Shelf <no-reply@9xshelf.quantum9x.com>"` in backend env vars.

## 4. Backend Deployment (Render)
1. Connect the repository to Render using `render.yaml` (Docker runtime in `backend/`).
2. Ensure `ENVIRONMENT=production` and `ALLOW_DEV_AUTH_BYPASS=false`.
3. Set `FRONTEND_URL` and `CORS_ORIGINS` strictly to your live frontend origin(s).
4. On boot, the container runs `alembic upgrade head` automatically before starting Uvicorn.
5. Verify `https://<your-api-host>/api/v1/health` returns `"status": "ok"` and `"database": {"status": "connected"}`.

## 5. First-Admin Provisioning & Launch Book Setup
1. Sign into the frontend once with your admin email via Firebase Authentication so you have your Firebase UID (visible in Firebase Console → Authentication → Users).
2. Run the secure provisioning CLI from a Render shell (or locally pointing `DATABASE_URL` at Supabase):
   ```bash
   python -m app.cli.provision_admin \
     --email your-admin@quantum9x.com \
     --firebase-uid <YOUR_FIREBASE_UID> \
     --name "Quantum9X Admin"
   ```
3. Sign into `/admin`, open **UPI Settings**, and set your real **Merchant UPI ID**, **Receiver Name**, optional QR image, and checkout instructions.
4. Under **Books**, create or publish **Python Programming: Zero to Project Builder** (₹149), upload its real cover (public), real original PDF (private), real preview PDF (public), enter concepts & chapters, confirm rights, and publish.

## 6. Frontend Deployment (Vercel)
1. Import the repo into Vercel with Root Directory set to `frontend`.
2. Add the 5 `VITE_*` environment variables.
3. Deploy and verify `vercel.json` SPA rewrites & security headers.

## 7. Post-Deploy End-to-End Verification Checklist
- [ ] Browse `/`, `/books`, and `/books/python-programming-zero-to-project-builder` logged out; verify 3D Hero & Concept Preview load smoothly.
- [ ] Sign up / sign in as a test customer via Google and Email/Password.
- [ ] Click **Buy Now**, verify server-computed ₹149 amount & flat scannable QR code.
- [ ] Complete a live ₹149 (or test-priced) UPI transfer, submit UTR + screenshot, verify status becomes `PENDING_VERIFICATION` and PDF reader stays blocked (403).
- [ ] Sign in as Admin, match UTR & amount against bank credit, approve via confirmation dialog.
- [ ] Confirm customer receives branded Resend approval email, book appears on `/dashboard/library` 3D shelf, opens in `/reader/:bookId`, saves progress, and downloads cleanly via short-lived signed URL.
