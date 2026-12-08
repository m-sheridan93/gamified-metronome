# Accounts & security

Plan for adding user accounts and a backend, written before any of it is built so the
security decisions are made deliberately rather than under pressure. Companions:
`vision.md` (principles), `roadmap.md` (sequencing), `mobile.md` (iOS/Android).

## Decision summary

- **Onboarding does not need accounts.** It's built on-device first, stored in the same
  save blob as sessions and presets.
- **Accounts come later**, only when there's a reason (see triggers below).
- **We never handle passwords ourselves.** Sign-in goes through a managed provider.
- **Provider: Neon** (Postgres database, with Neon Auth for sign-in and the Data API for
  the app). Schema and setup steps are in `db/`.
- **First sign-in method: email one-time codes**, with no social login yet, so neither
  Sign in with Apple nor a paid Apple developer account is needed (see "Sign-in methods").
- **Local-first:** the app stays fully usable without an account. Signing in is optional
  and uploads the user's existing on-device data.

## When accounts become necessary

Add accounts when one of these is actually wanted, not before:

1. **Backup.** Today, a lost phone or cleared browser data loses the user's history.
2. **Sync across devices**, e.g. phone and laptop sharing one practice history.
3. **Social features and teacher mode**, which need other people's data by definition.

## Principles

- **Don't build auth.** Hand-rolled login is where most security failures come from.
  A managed provider handles password hashing (salted, slow algorithms like bcrypt or
  argon2), email verification, password reset, brute-force protection, OAuth, session
  tokens, and multi-factor auth.
- **Prefer no passwords at all.** A password we never store can't leak. Lead with
  passwordless options: email one-time codes first, then Sign in with Apple and Google.
- **Collect the minimum.** Only store what a feature needs. Onboarding answers are low
  sensitivity but still personal data under GDPR.
- **Every table is private by default.** Access rules live in the database (Row Level
  Security), not just in app code.

## Provider choice

| Option | Database | Notes |
|---|---|---|
| **Neon** (chosen) | Postgres (SQL) | Serverless Postgres with Neon Auth and a Data API; Row Level Security keeps users apart. Generous free plan (1 GB per project, scales to zero when idle). SQL suits a fullstack dev. |
| Supabase | Postgres (SQL) | The most widely used option: auth, database, file storage, and realtime in one. Also a good fit; we don't need storage or realtime yet. |
| Firebase | Firestore (NoSQL) | Mature, Google-run. Security rules language instead of SQL. Data modelling differs from what we have. |
| Clerk / Auth0 | none (auth only) | Excellent auth UIs, but a database is still needed separately, so two vendors instead of one. |

## Sign-in methods

Researched December 2026 (sources at the end of this section).

**Start with email one-time codes only.** The user types their email, gets a 6-digit
code, and types it in. No password to forget or leak, and no redirects.

- **Why not Apple and Google straight away:**
  - App Store guideline 4.8 only requires Sign in with Apple (or an equivalent) when an
    app offers a third-party or social login such as Google. An app that uses only its
    own sign-in (email codes) is exempt.
  - Sign in with Apple needs the paid Apple Developer Program ($99 a year); the free
    Personal Team can't add the capability. The same goes for Universal Links, which
    social sign-in needs in production (below).
- **Later, for an App Store release:** add Sign in with Apple and Google together, once
  there's a paid developer account and a domain for Universal Links.
- **Email + password:** possible, but not planned; codes are simpler and safer.

### What Neon Auth supports

- Neon's managed auth (Managed Better Auth) supports email + password, email one-time
  codes, and OAuth with Google, GitHub, Vercel, Microsoft, Apple and Discord. Apple was
  added in late October 2026. It needs a Services ID, Team ID, Key ID and the `.p8` key,
  and Apple only accepts an HTTPS return URL (Neon's own callback).
- Free plan: up to 60,000 monthly active users per project.
- In-app account deletion is required by guideline 5.1.1(v) for any app that lets
  people create an account.

### Making it work in the iOS app

- Neon's web client keeps the session in a cookie on Neon's domain. iOS web views block
  cookies from other domains, so that flow doesn't work inside the app.
- Neon's Capacitor guide uses **`@capgo/capacitor-neon`**, a community plugin by Capgo
  (not an official Neon SDK; version 8 for Capacitor 8). It signs in from native code,
  keeps the session in the iOS Keychain (meeting the "secure storage" rule below), and
  gives the app a 15-minute JWT for the Data API, refreshed automatically. It supports
  email + password, email one-time codes, and OAuth with Google, GitHub and Vercel
  through the system browser. Its guide doesn't mention Apple.
- Managed Better Auth only redirects to http(s) URLs on trusted domains, not custom URL
  schemes, so OAuth in production needs Universal Links on our own domain. Email codes
  need no redirect at all, which is another reason to start with them.
- The plugin doesn't work on the web (every method throws), so the web build would need
  Neon's browser client, or could stay local-only.

Sources: [Neon OAuth setup](https://neon.com/docs/auth/guides/setup-oauth),
[Neon changelog, 30 Oct 2026](https://neon.com/docs/changelog/2026-10-30),
[About Managed Better Auth](https://neon.com/docs/auth/about),
[Neon Capacitor guide](https://neon.com/guides/capgo-capacitor-neon),
[App Store Review Guidelines 4.8 and 5.1.1](https://developer.apple.com/app-store/review/guidelines/),
[Sign in with Apple requires program membership](https://developer.apple.com/forums/thread/766107).

## Data model

The on-device save blob was shaped for this from the start (stable ids, ISO timestamps),
so it maps onto tables directly:

| Table | From | Key columns |
|---|---|---|
| `profiles` | `state.profile` (onboarding) | `id` = auth user id, instruments, level, genres, focus, goals, timestamps |
| `sessions` | `state.sessions` | `id` (uuid), `user_id`, type, started/ended, duration, details |
| `presets` | `state.presets` | `id` (uuid), `user_id`, name, blocks (jsonb), timestamps |
| `daily_practice` | `state.dailySeconds` | `user_id`, date, seconds |

Lifetime totals and streaks can be derived from these rather than stored.

### Row Level Security (the important part)

The app never holds a database password. It calls Neon's **Data API** with the
signed-in user's token, and Row Level Security stops anyone reading or writing rows
that aren't theirs. `auth.user_id()` is the user id from that token. Every table gets
RLS switched on, with a policy like:

```sql
alter table sessions enable row level security;

create policy "Own sessions" on sessions for all to authenticated
  using (user_id = auth.user_id()) with check (user_id = auth.user_id());
```

The full schema is `db/migrations/001_initial_schema.sql`.

The **connection string** (database password) bypasses all of this. It must never be
shipped in the app or committed to git; it's only for migrations and admin work from
the author's computer, kept in `.env.local`.

## Local-first migration

1. The app works with no account, exactly as today.
2. When the user signs in for the first time, upload their on-device profile, sessions,
   presets, and daily totals. Stable ids make this safe to retry (upsert by id, no
   duplicates).
3. After that, the database is the source of truth and the device keeps a cached copy
   so practice still works offline.

## App store and legal requirements

- **Account deletion:** both Apple and Google require that users who can create an
  account can also delete it from within the app, along with its data.
- **Apple login rule:** if the iOS app offers a third-party login such as Google, it must
  also offer a privacy-focused alternative. Sign in with Apple satisfies this.
- **GDPR (EU):** a privacy policy stating what's collected and why, a way to export data,
  and deletion on request. Keep data in an EU region where possible.
- **Google Play data safety form** and Apple **privacy nutrition labels** have to
  describe the data collected.

## Security checklist (before launching accounts)

- [ ] RLS enabled on every table, with policies tested against a second user's data.
- [ ] No connection string or other secret in the app bundle or the repo (and no
  `VITE_`-prefixed secrets).
- [ ] Only passwordless/OAuth methods enabled (or provider-hashed passwords if offered).
- [ ] Email verification on, rate limits left at provider defaults or stricter.
- [ ] Sessions stored in secure storage on mobile.
- [ ] Redirect URLs restricted to our own domains and app schemes.
- [ ] In-app account and data deletion works end to end.
- [ ] Privacy policy published; store privacy forms filled in.

## Open questions

- Which trigger (backup, sync, or social) will actually prompt adding accounts?
- ~~Does Neon Auth support Sign in with Apple and redirects into the app?~~ Answered in
  "Sign-in methods": Apple yes, but social sign-in needs a paid developer account and
  Universal Links, so the first version uses email codes only.
- Is the community `@capgo/capacitor-neon` plugin acceptable, or should sign-in be a
  small plugin of our own (like KeepAwake)? Check its maintenance and code before use.
- Teacher mode needs shared access between users; its RLS policies are more complex and
  should get their own plan when it's in scope.
