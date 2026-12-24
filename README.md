# Ghar Kharch · घर खर्च

A shared household ledger built with Next.js App Router, React, strict TypeScript, PostgreSQL and Supabase. The interface supports rupees, family budget cycles, transaction search, account transfers, bills, goals, shopping, settlement tracking, reports and household management.

**Release status** — development build. The local tests exercise database logic, provider policy contracts and server rendering. Validate against a real Supabase project and browsers before handling personal financial data. Known limits are listed below.

## Run locally

Use Node 22.22 or a newer supported Node 22 release and npm 10. From this directory run

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [localhost](http://127.0.0.1:3000). With both Supabase variables absent, development mode loads the disposable Patel Family database in PGlite. The preview runs as Rajesh, the seeded owner. Switch between [Rahul’s member dashboard](http://127.0.0.1:3000/demo/member), [Neha’s viewer dashboard](http://127.0.0.1:3000/demo/viewer) and [Rajesh’s owner dashboard](http://127.0.0.1:3000/demo/owner) from the top-right profile menu. This selection applies to the browser session. All preview links return 404 when Supabase is configured or in production. It is a shared in-memory SQL sandbox with no login. It resets on process restart. Keep it on loopback, use sample data only and expect a short startup delay. The header says “Local demo”. The demo polls for updates and has no external file storage or scheduler. Production never enables this mode.

The app uses webpack and the TypeScript compiler API. The package lock was assembled with locally cached packages while the npm registry was unavailable. The installed Next.js release is 16.5.3. Verify the lock with a clean online installation and check dependency advisories before release.

Member and viewer accounts use a personal home screen. Members can use the center + button on mobile to record spending, income, splits and goal contributions. Viewers have shortcuts to read family records with no financial editing controls. Tap More for the rest of the family features. Owner and admin accounts use the management dashboard. Restart an already running development server after updating the sample seed to load the viewer role.

## Supabase Cloud

1. Create a fresh Supabase project. Use a separate project for staging. Keep the private schema `gk` out of the Data API exposed schemas.
2. In the SQL editor run the complete contents of the following scripts, once each, in order. For an existing deployment, use versioned migrations and review grants and overlapping policies before applying changes.
   - `supabase/migrations/001_household.sql` creates the household tables, indexes, RLS and read snapshot.
   - `supabase/migrations/002_commands.sql` adds the transactional write API, role checks, alerts and recurring ledger worker.
   - `supabase/migrations/003_supabase.sql` adds private Broadcast and Presence authorization, the private household storage bucket and the hourly pg_cron job. Enable Cron in the project first if required. The migration assumes the Supabase managed Realtime and Storage schemas.
3. Disable public Realtime channels in the project Realtime settings. Allow authenticated private Broadcast and Presence. Changes are sent via triggers, so this app does not require publishing the ledger through Postgres Changes. Ensure no other broad policies grant access to the bucket or channels.
4. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project API settings. Restart development after changes. Set `SUPABASE_SECRET_KEY` only in the server environment if self-service account deletion is needed. The secret key must never be prefixed with NEXT_PUBLIC or placed in a client component. Normal operations use the current user's session.
5. In Authentication, enable email and password sign-up and confirmation. Configure production SMTP, email limits, the Site URL and allowed callback URLs. For local use allow `http://127.0.0.1:3000/auth/callback` and the same path with `?reset=1`. Add exact HTTPS equivalents for each deployment. Open email links in the browser that started sign-up or recovery so the PKCE verifier is available.
6. Register your first user and create a household. In Invitations, create a one-use invite as a member or viewer. Copy the link immediately. Only its digest is persisted. Each link expires after seven days. Optional approval is handled in Invitations. Owners can promote members and transfer ownership. Users must leave the household before deleting their account. An owner must first transfer ownership or delete the family.

**Google** — Create an OAuth web client in Google Cloud, configure the consent screen and add the Supabase provider callback URL shown in Authentication → Providers → Google to the authorized redirect URIs. This is normally `https://PROJECT_REF.supabase.co/auth/v1/callback`. Enter the Google client ID and secret in Supabase, enable the provider and set `NEXT_PUBLIC_GOOGLE_AUTH=true` before building. Google credentials stay in Supabase. The return route in this app is `/auth/callback`.

**Phone** — Configure a phone provider, SMS template, OTP rate limits and abuse protection in Supabase before setting `NEXT_PUBLIC_PHONE_AUTH=true`. Enter an international phone number on the login screen.

**Local Supabase** — With Docker and the Supabase CLI installed, run `supabase init` in the project, disable automatic seed loading in the generated config for ordinary auth tests, then use `supabase start` and the local URL and public key from the CLI. Use local test mail for confirmations. The provided `supabase/seed.sql` is only for disposable development databases. It inserts synthetic user rows without sign-in credentials and is loaded automatically by the PGlite harness. Never run it in a live project.

## Architecture and money rules

- `src/app/[[...path]]` resolves the public, onboarding and protected routes. The server checks the session and membership before loading the workspace. The proxy refreshes Supabase cookies. Server actions use Zod and role checks, and PostgreSQL rechecks the actor on every command.
- `src/components` contains the workspace, charts, dashboard, form editor and feature modules. TanStack Query stores the current authorized snapshot. Zustand manages the navigation state. Broadcast messages carry a transaction identifier only. Clients reload under RLS when subscribed, on invalidation, on reconnect and periodically. Presence is informational.
- `src/lib/money.ts` handles Indian grouping, exact paise parsing, safe integer totals, budget windows, refunds and split remainders. Amounts in SQL are bigint paise. Only the ledger drives account balances. Transfers and reconciliation adjustments affect balances and are excluded from income and expenses. Use a negative balance to represent a card liability. Pay a credit card by transferring to that account.
- Goal amounts are earmarks. Record a separate transfer if cash moves between real accounts. A split settlement changes an obligation only. Paying a bill or converting a purchased item creates one linked expense in a locked database operation. Linked expenses are protected against independent deletion. Stop an active recurring series from its original transaction. Recurring ledger entries are monthly. Recurring bills generate their next instance when paid.
- `public.act` is the narrow write API. Direct writes are revoked on household tables. Family-scoped foreign keys block cross-household associations. Commands use UUID retry keys, a family row lock, version checks on ledger edits and an activity trail. Files use private object paths scoped by family and uploader with 60-second signed download URLs. Avoid entering bank credentials or card details anywhere in the app.
- `npm run types` regenerates the row types from PostgreSQL metadata. Run it after schema changes. The test bootstrap supplies an isolated auth schema for database tests. Do not apply it to Supabase.
- The offline service worker caches only the public offline page. In an already-open app, new expenses without receipts can queue in the current tab. The queue uses Web Crypto AES-GCM with a non-extractable IndexedDB key, scoped to a user and family. Keep the tab open through reconnection. Closing it or signing out can discard drafts. Same-origin scripts can still use the key. No offline copy of the ledger is provided.
- CSV import accepts the exported column order `date,title,kind,amount,category,member,account,method`. Use ISO dates, decimal rupees, existing names and one row per line. Review duplicates and errors before import. The limit is 100 rows per batch. Import is sequential. Excel export uses SpreadsheetML XML. PDF export uses the browser print dialog.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

The automated suite uses Node's test runner and PGlite. It covers access isolation, invitations, roles, CRUD, edit conflicts, bulk updates, split and transfer invariants, repeat payments, shopping, removal, ownership, scheduled activity, reconciliation, money and date boundaries, CSV validation and server rendering. The provider contract test uses stand-in schema objects to execute the storage and Realtime policy SQL. It does not open a WebSocket or upload a file. PGlite serializes work on one connection. Exercise concurrency against actual PostgreSQL sessions as a release check.

Run `npm run test:e2e` with a running server and installed Chrome. Set `CHROME_PATH` for a non-standard install. It defaults to localhost:3000 and can use the local demo. Set `TEST_URL` to match the development origin. For the live two-user test use an isolated test family, two confirmed English-language accounts and the environment variables `TEST_OWNER_EMAIL`, `TEST_OWNER_PASSWORD`, `TEST_MEMBER_EMAIL`, `TEST_MEMBER_PASSWORD`. It creates, edits and soft-deletes an expense, toggles connectivity and changes language and theme. Never use real family data. In staging, separately verify two simultaneous payments, invite approval and revocation, member removal while subscribed, attachment access, Google and email callbacks, Cron execution, mobile installation and draft replay.

## Vercel

1. Import the Git repository into Vercel with this directory as the project root. Choose Next.js, Node 22, `npm ci` and `npm run build`.
2. Set environment variables separately for staging and production. Public variables are compiled into the client. Rebuild when changing them. Keep test account credentials out of production.
3. Configure Supabase Auth redirects for the final HTTPS domain, apply the migrations, enable private Realtime and confirm the scheduled job runs. Check backups, retention and alerts for database errors. Deploy after staging checks.
4. On a supported browser choose Install app from the sidebar or browser menu. On iPhone use Share → Add to Home Screen. Verify HTTPS, icons and offline fallback.

## Remaining release work

- Validate a clean online package installation, browser workflows, OAuth, email delivery, storage, private socket revocation, cron and Vercel deployment. Complete an accessibility and security review before using real financial data.
- The dashboard and filters use a full family snapshot with client-side transaction paging. Activity and notifications show the newest 100 rows each. Move large households to server pagination and aggregate queries. Large exports, long-history reports and high write concurrency need load testing.
- The interface has English, Hindi and Gujarati strings for navigation and common actions. Some forms, authentication, reports, validation and event messages are English. Translation uses a local dictionary. The bundled font fallback is Geist. The component layer uses Tailwind and locally implemented UI primitives.
- The schema consolidates some requested tables. Profiles hold preferences, family rows hold cycle settings, transfers share the ledger, budgets carry optional category and member scopes, and bills represent individual occurrences. Access uses fixed roles. Each user has one active family. All transactions are family-visible. Currency is INR and cycle start days are 1–28.
- Advanced report variants, independent per-feature permission switches, shared versus private expenses, full notification preferences, email and browser push delivery, swipe controls and a complete offline conflict-management interface are not implemented. Storage lifecycle cleanup after deletion and account data retention require an operational policy.
