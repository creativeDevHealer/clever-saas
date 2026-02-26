# Clever SaaS

Full-stack Next.js 16 app for sales hiring:
- Role-based auth (`CANDIDATE` / `EMPLOYER`)
- Multi-step onboarding flows
- Employer job posting pipeline + candidate matching
- Messaging + notifications
- Stripe checkout for employer posting packages

## Stack

- Next.js App Router + TypeScript
- Prisma ORM
- Supabase (PostgreSQL)
- Stripe Checkout + Webhooks

## 1) Local Setup

1. Copy env file:

```bash
cp .env.example .env
```

2. Install dependencies:

```bash
npm install
```

3. Set your Supabase connection string in `.env`:

```env
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require
```

4. Apply migrations:

```bash
npm run db:migrate
```

5. Run development server:

```bash
npm run dev
```

App runs at `http://localhost:3000`.

## 2) Required Environment Variables

- `DATABASE_URL`: Supabase PostgreSQL connection string
- `AUTH_SECRET`: long random secret for session JWT cookies
- `APP_URL`: public app URL (local: `http://localhost:3000`, prod: your domain)
- `GOOGLE_CLIENT_ID`: Google OAuth client id (optional but required for Google auth)
- `GOOGLE_CLIENT_SECRET`: Google OAuth client secret (optional but required for Google auth)
- `STRIPE_SECRET_KEY`: Stripe secret key
- `STRIPE_WEBHOOK_SECRET`: Stripe webhook signing secret

## 3) Stripe Setup

1. In Stripe Dashboard, create products/pricing as needed (app currently creates one-time checkout sessions dynamically).
2. Add webhook endpoint:
   - URL: `https://<your-domain>/api/payments/webhook`
   - Events:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `checkout.session.async_payment_failed`
     - `checkout.session.expired`
3. Copy webhook signing secret into `STRIPE_WEBHOOK_SECRET`.

Local webhook testing (optional):

```bash
stripe listen --forward-to localhost:3000/api/payments/webhook
```

## 4) Deploy on Vercel

1. Import the repo in Vercel.
2. Set all environment variables listed above.
3. Add Supabase database URL to Vercel Environment Variables (`DATABASE_URL`).
4. Trigger deploy.

Build command already runs Prisma generate:

```bash
npm run build
```

If you add new Prisma migrations, run:

```bash
npm run db:migrate
```

against production database before/after deploy (your deployment process choice).

## 5) Useful Scripts

- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run lint`
- `npm run db:generate`
- `npm run db:migrate`
- `npm run db:studio`
