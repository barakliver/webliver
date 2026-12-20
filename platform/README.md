# Liver Productions platform

The event production platform: one sign-in, four tabs, one page per event.

- **Stack:** Next.js (App Router), Tailwind, Supabase (Postgres, auth, row-level security).
- **Sign-in:** email plus a 6-digit code. No passwords. The first account ever created becomes the
  producer; every later account starts with no access until it is attached to an event.
- **Access rules live in the database**, not in the UI. See `supabase/schema.md`.

## Run locally

```bash
cp .env.example .env.local   # fill in the project URL and publishable key
npm install
npm run dev
```

## Checks

```bash
npm test        # bar calculator formulas
npm run build   # type check and production build
```

## Layout

- `app/login`, `app/auth/confirm`: sign-in by code, or by the link in the same email.
- `app/(app)`: the signed-in area. `today`, `events`, `events/[id]`, `leads`, `more`.
- `app/contact`: public form. It can add a lead and read nothing.
- `app/actions.ts`: every write. Each runs as the signed-in user, so RLS decides.
- `lib/bar.ts`: bar calculator. The formulas come from the product brief; do not change them here.
