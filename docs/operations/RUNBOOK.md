# M3 operations runbook

Status: implemented local safeguards and a passing synthetic logical restore rehearsal. The site runs on Vercel, Supabase and Auth0 EU with a daily cleanup cron and a confirmed Sentry alert email. No managed backup or deployed restore drill has been configured. This document is an executable checklist for the eventual staging operator, not evidence of production readiness.

## Vercel and Supabase setup

The platform decision (2026-10-28) is Vercel for the app and Supabase PostgreSQL in Frankfurt as the database. The repository contains the configuration (`demo/vercel.json`: functions in `fra1`, a daily cleanup cron); the user opens the accounts and enters every secret. Never paste secrets into chat, commits or screenshots.

### Supabase project

1. Region **Central EU (Frankfurt)**, Data API **off**, "Automatically expose new tables" **off**, automatic RLS **off** (the migrations enable RLS themselves), Postgres (not OrioleDB). Under Database settings turn on **Enforce SSL**.
2. Download the project's **CA certificate** (Database settings, SSL configuration). Its PEM text is `DATABASE_CA_CERT`. With it every connection uses TLS and verifies the server; TLS options in a connection URL are ignored, so they cannot weaken this.
3. From the **Connect** dialog copy two connection strings into a password manager:
   - **Session pooler** (port 5432, user `postgres.<project-ref>`): `DATABASE_ADMIN_URL`, for migrations only. The migrator needs a session (advisory lock, `CREATE ROLE`), so do not use the transaction pooler for it. URL-encode special characters in the password.
   - **Transaction pooler** (port 6543): the app's `DATABASE_URL`, after replacing the user `postgres.<project-ref>` with **`aisistent_app.<project-ref>`** and the password with `DATABASE_APP_PASSWORD`. The project ref suffix is required on the shared pooler; without it Supabase answers "Tenant or user not found".
4. Generate `DATABASE_APP_PASSWORD` (32+ printable ASCII characters, no spaces), for example: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Generate `RATE_LIMIT_SECRET`, `CRON_SECRET` and `AUTH0_SECRET` the same way, each separately.

### The short way: `npm run setup:supabase`

From `demo/` in an up-to-date checkout, this does steps 3 and 4 above, the migrations below, and prepares the Vercel variables, on your own computer:

1. Run `npm run setup:supabase` once. It creates `demo/.env.supabase.local` (git-ignored) as a template.
2. Fill in the session pooler address as Supabase shows it, the database password, the path to the certificate, and the Vercel address; add the Auth0 values if you have them (or keep them in `.env.auth0.local`).
3. Run the command again. It applies the migrations, sets up `aisistent_app`, connects through the transaction pooler as that login with the verified certificate, and writes `demo/.env.vercel.local`. Existing secrets are reused when that file already exists, so running it again is safe (for example after adding Auth0 values or a migration).
4. Configure Auth0's MFA factor and post-login Action ("Two-step sign-in" below), then in Vercel use **Import .env** with that file, Production only, and redeploy. Generated production settings always require MFA (`AUTH_REQUIRE_MFA=true`), including regenerated settings; imports must not disable an existing requirement.
5. Once the checks below pass, delete both files. They hold secrets, and a project folder inside OneDrive syncs them to the cloud. Without `.env.vercel.local` setup refuses to replace an existing login; `setup:supabase:new-secrets` explicitly rotates its secrets.

Secret values are never printed. The manual steps below do the same thing.

### Migrations (from a trusted computer, never in the Vercel build)

For a commit that adds a migration, run `npm run migrate:supabase` from `demo/` in an up-to-date checkout. It reads the three Supabase entries of `demo/.env.supabase.local`, applies new migrations as the owner, and changes nothing else: not the `aisistent_app` password, not a secret, no file, so Vercel needs no update. Do not rerun `npm run setup:supabase` for that: without `.env.vercel.local` it would make a new app password and new secrets, and it now stops instead when the login already exists. `npm run setup:supabase:new-secrets` replaces them on purpose; import the new file into Vercel and redeploy at once.

Line endings do not matter. A migration's checksum is taken over its text with LF line endings, and a stored checksum of the same text with CRLF endings also counts as unchanged. A Windows checkout with Git's `core.autocrlf` and a Linux one therefore agree. The live database holds both kinds: as of 2026-11-14, 0004 and 0005 have LF checksums and the others CRLF. Since 2026-11-14, `.gitattributes` keeps `*.sql` files LF in every new checkout. "Migration … was changed after it was applied" now means the text really differs: check out the deployed release; never edit an applied file or `public.schema_migrations`.

Every migration run, whichever command starts it, also takes away the privileges Supabase's API roles (`anon`, `authenticated`, `service_role`) hold on the `app` schema, its tables, sequences and routines, and `public.schema_migrations`. Supabase grants them by default on objects its `postgres` role creates; the app uses only `aisistent_runtime`. Where the roles do not exist the step does nothing. The restore drill lists every grantee, so it shows whether any came back.

The manual way, already done if you used `npm run setup:supabase`. PowerShell, from `demo/` in an up-to-date checkout:

```powershell
$env:DATABASE_ADMIN_URL = "<session pooler URL>"
$env:DATABASE_APP_PASSWORD = "<generated app password>"
$env:DATABASE_CA_CERT = Get-Content -Raw "<path to the downloaded CA certificate>"
npm run db:migrate
```

Expected output: the applied migrations and "Application database login is up to date." Then close the terminal so the owner URL does not stay in its environment. Rerun the same command before deploying any commit that adds a migration. The command also sets `statement_timeout = 10s` and `idle_in_transaction_session_timeout = 30s` on `aisistent_app`; they are role settings because the transaction pooler drops connection options.

### Vercel project

Import the GitHub repository with **Root Directory `demo`** (Next.js preset, default build and install commands), Node.js 24. Set these variables for the **Production** environment only; preview deployments have other addresses and stay demo-only without them:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Transaction pooler URL with `aisistent_app.<project-ref>` and the app password |
| `DATABASE_CA_CERT` | The Supabase CA certificate (PEM text) |
| `DATABASE_POOL_MAX` | `3` (each function instance has its own pool; Supavisor shares the database connections) |
| `RATE_LIMIT_SECRET` | Generated, 32+ characters |
| `RATE_LIMIT_IP_HEADER` | `x-forwarded-for` (Vercel overwrites it with the client address to prevent spoofing; a value that is not a single address falls back to the shared budget) |
| `CRON_SECRET` | Generated, 32+ characters; Vercel sends it to the cleanup route |
| `APP_BASE_URL` | `https://<project>.vercel.app` (the production address, no trailing slash) |
| `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET` | From the Auth0 application |
| `AUTH0_SECRET` | Generated, 32+ characters |
| `AUTH_REQUIRE_MFA` | `true`; configure the Auth0 factor and post-login Action before enabling privileged writes |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional: the Sentry project's DSN; see "Error reporting (Sentry)". Read at build time, so redeploy after changing it. It is sent to browsers by design and is not a secret |
| `LETTERMINT_API_TOKEN`, `EMAIL_FROM` | Optional: see "Invitation email (Lettermint)". The token is a secret; without both, invitations stay link-only |
| `ASSISTANT_ENABLED`, `ANTHROPIC_API_KEY` | Optional: see "AI assistant (Anthropic)". The key is a secret; the assistant is off unless `ASSISTANT_ENABLED` is exactly `true` and a key is set |
| `ASSISTANT_MODEL`, `ASSISTANT_DAILY_BUDGET_USD` | Optional: default `claude-haiku-5-5` and `1` (US dollars per UTC day, all firms together) |
| `ASSISTANT_EFFORT` | Optional: `low`, `medium` (default) or `high`, how much the model thinks before each reply. At `low` Haiku sometimes corrected itself in the visible reply |
| `VOICE_ENABLED`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `VOICE_AGENT_SECRET` | Optional: see "Voice test call (LiveKit)". The API secret and `VOICE_AGENT_SECRET` are secrets; the test call is off unless `VOICE_ENABLED` is exactly `true`, every value is set and the AI assistant is on. `VOICE_AGENT_NAME` is optional (default `aisistent-voice`) |
| `AUTH0_MANAGEMENT_CLIENT_ID`, `AUTH0_MANAGEMENT_CLIENT_SECRET` | Optional: see "Account deletion". The secret is a secret; without both, a deleted person's sign-in at Auth0 waits in a queue |

Never set `DATABASE_ADMIN_URL` or `DATABASE_APP_PASSWORD` in Vercel. After saving the variables, **redeploy** (variables apply to new deployments only). In the Auth0 application add `https://<project>.vercel.app/auth/callback` (callback) and `https://<project>.vercel.app/` (logout).

### Checks after the deploy

1. `/api/health/` returns `{"status":"ok"}`; `/account/` shows "Prijava".
2. Sign up, confirm the email, create an organization, add a knowledge entry, reload: it is still there.
3. Vercel → Settings → Cron Jobs → run `/api/cron/cleanup/` once; the logs show `{"event":"operations.cleanup","result":"success",…}`. Without `CRON_SECRET` the route answers 503, with a wrong one 401.
4. Supabase → Database → roles: `aisistent_app` exists, is not a superuser and has no BYPASSRLS.

## Release and configuration

`npm run db:migrate` sets the `aisistent_app` password as a SCRAM-SHA-256 verifier, so statement logs never contain it. `DATABASE_APP_PASSWORD` must be at least 32 printable ASCII characters without spaces (a generated random value). The current risk register is [m3-evidence.md](../security/m3-evidence.md).

Use Node.js 24 and PostgreSQL 17. Run from `demo/`: `npm ci`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`. Stop this project's development server before the HTTP suite; it starts its own disposable database, mock identity provider and Next server. Tests use example identities only.

Before staging receives traffic:

1. Record the release commit and a verified database backup. Apply migrations with `npm run db:migrate` using a separate migration identity where possible. Migrations are ordered, checksum checked and transactional. Never edit an already applied SQL file.
2. Supply a restricted `DATABASE_URL` for `aisistent_app` to the web service, never the owner URL (on Vercel and Supabase: see "Vercel and Supabase setup" above). `appConnectionString` can still derive the URL from `DATABASE_ADMIN_URL` and `DATABASE_APP_PASSWORD` for hosts that need it, but that puts the owner credential into the web process; do not use it on Vercel.
3. Set `RATE_LIMIT_SECRET` to an independently generated random secret of at least 32 characters, identical across all replicas. Keep it in the deployment secret store, separate from `AUTH0_SECRET`. Missing/short secrets or an unavailable limiter return 503 for protected requests. Do not disable this behavior to resolve an incident.
4. Leave `RATE_LIMIT_IP_HEADER` unset until the selected ingress is verified to **overwrite** that header with a single canonical IP and direct access to the origin is blocked. On Vercel use `x-forwarded-for`, which Vercel documents as overwritten to prevent spoofing; keep Cloudflare in DNS-only mode so no second proxy changes it. The implementation does not trust `X-Forwarded-For` by default or parse chains. Missing/invalid addresses use one shared `unknown-client` budget. This protects against spoofing but can throttle unrelated visitors, so ingress verification is a staging gate.
5. Configure the identity callback/logout addresses and require privileged-account MFA before real data. `AUTH_REQUIRE_MFA=true` gates organization creation, team changes and workspace writes. Check fresh MFA and non-MFA sessions against actual HTTP operations.
6. Configure cleanup and alerts below. Confirm `/api/health/` responds, then test sign-in, organization save, invite/accept, role change and removed-member denial. Health is liveness only; it does not prove database or identity availability.

No new provider account, paid service or public deployment is authorized by this runbook. The existing private Sites preview still shows M1; this application now requires a Node.js server and must not be republished as a static export.

## Request limits

The PostgreSQL limiter atomically admits a bounded number of requests per fixed window across all replicas. A window begins with its first request. Rejected requests do not extend it. The database stores only an HMAC digest, counter and expiry; neither raw IP addresses nor user identifiers are stored in these rows. Digests are pseudonymous operational data, not guaranteed anonymous data.

| Scope | Budget | Identity |
| --- | --- | --- |
| Login | 30 / minute | Ingress IP or shared fallback |
| Callback | 60 / minute | Ingress IP or shared fallback |
| Logout and back-channel logout | 120 / minute | Ingress IP or shared fallback |
| Other `/auth/*` paths | 60 / minute | Ingress IP or shared fallback |
| Every page POST, including native forms | 180 / minute | Ingress IP or shared fallback |
| Organization creation | 5 / hour | Verified server-resolved account |
| Workspace saves | 90 / minute | Verified server-resolved account |
| Team changes | 30 / minute | Verified server-resolved account |
| Invitation acceptance | 20 / minute | Verified server-resolved account |
| Organization export | 10 / hour | Verified server-resolved account |
| Organization deletion | 10 / hour | Verified server-resolved account |
| Sign-out on all devices | 10 / hour | Verified server-resolved account |
| Knowledge import from a web page | 20 / hour | Verified server-resolved account |
| Test chat messages | 12 / minute | Verified server-resolved account |
| Test chat messages per firm | 200 / 24 hours | Organization, counted after membership is confirmed |
| Website chat settings | 30 / hour | Verified server-resolved account |
| Website chat messages | 8 / minute and 40 / hour | Ingress IP or shared fallback |
| Website chat conversation reloads | 30 / minute | Ingress IP or shared fallback |
| Website chat messages per firm | The firm's daily limit (default 300, 10 to 5,000) / 24 hours | Organization, counted only for messages that reach its assistant |
| Voice test calls | 10 / hour | Verified server-resolved account |
| Voice test calls per firm | 30 / 24 hours | Organization, counted after membership, MFA and budget checks |
| Voice worker requests (open and finish a call) | 120 / minute | Ingress IP or shared fallback, before the secret is checked |

User budgets span organizations and sessions. Callbacks and logout have separate budgets so a login burst does not consume their quota. Proxy rejection returns 429 and `Retry-After`, `Cache-Control: no-store`, and a server-generated `x-request-id`. Limiter failures return 503 with a 30-second retry instruction. Action-level rejections use the existing Serbian form/save error UI; they perform no write. Unsaved editor changes remain in browser memory; after waiting, editing again triggers another save.

URL knowledge imports make outbound GET requests from the web service: standard ports only, public addresses only (checked when connecting), at most 10 s and 2 MB per import, no cookies or credentials, and the address is never logged. When hosting is chosen, allow outbound 80/443 and block private ranges and metadata addresses at the network level as a second layer (risk R16). A spike of `knowledge.import` outcomes `denied` can mean someone is probing internal addresses; check the request IDs and the user's activity.

These are staging defaults, not measured production capacity. Set ingress connection/body limits and DDoS controls when hosting is chosen: a database limiter alone cannot protect network or connection saturation. Unauthenticated GET pages and `/api/health/` are not globally throttled. Future APIs, downloads, uploads and integrations need their own budgets. Observe legitimate shared-IP usage before tuning limits in `lib/operations/rate-limits.ts`.

## Cleanup job

On Vercel, `demo/vercel.json` calls `/api/cron/cleanup/` daily at 03:15 UTC (Hobby runs cron jobs at most once a day, within the hour). The route runs only with `Authorization: Bearer <CRON_SECRET>` (Vercel adds it when `CRON_SECRET` is set; 503 without a configured secret, 401 otherwise) and returns counts only. Daily is enough at the current scale: expired sessions and invitations are already refused when read; cleanup only removes them. Move to a shorter interval with a paid plan if tables grow.

Elsewhere, run `npm run ops:cleanup` from `demo/` with **only the restricted `DATABASE_URL`** (plus `DATABASE_CA_CERT` for Supabase). Both paths use `lib/operations/cleanup.ts`, which refuses an owner, superuser, BYPASSRLS or owner-role-member connection. A cron entry on a Node host could be:

```cron
*/15 * * * * cd /srv/aisistent/demo && npm run ops:cleanup
```

Inject the connection secret through the scheduler's secret store, never the cron line. This schedule is a proposed staging default and **has not been activated**.

Each pass removes at most 500 expired sessions, 500 expired invitations and 500 expired rate buckets; a run stops after at most 20 passes. Accepted/revoked invitation rows are retained until their original expiry. Activity log events are kept for 365 days (migration 0015, reported as `auditEvents`), at most 500 a pass. Member access remains. Expired or purged links cannot be accepted; a purged link shows “not found” rather than “expired”. The Vercel route then also removes waiting Auth0 identities ("Account deletion") and logs `operations.identity_deletion` with counts.

The command prints count-only `operations.cleanup` JSON and exits nonzero on failure. `reachedPassLimit=true` means another run may be needed. Locked rows are skipped and picked up on later runs; a low count alone does not prove an empty backlog. Parallel runs safely skip each other's locked rows. Failed statements roll back their transaction; rerunning is safe. Sign-in no longer performs random cleanup.

## Logs and alerts

Application operational events use an allowlist: timestamp, severity, fixed event/operation, success/denied/error, generated request ID and bounded retry time. They never serialize arbitrary exception messages, SQL parameters, tokens, cookies, invitation links, emails, workspace contents or raw IPs. Team audit records are separate, access-controlled business records and still contain actor/target references.

Relevant events: `request.blocked`, `rate_limit.unavailable`, `action.completed`, `action.failed`, `auth.callback_failed`, `database.idle_error`, and the count-only cleanup result. SDK, Next development output, reverse-proxy access logs and database statement logs are outside this serializer. Configure those sinks to redact query strings, auth callbacks, cookies and `/invite/<token>/` paths. Keep SQL statement/parameter logging off around credentials and session payloads. Do not send debug logs to an external service without reviewing that service and its retention/access controls. These exclusions follow [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

Before staging, name a primary and backup operator and configure a restricted log sink and alert destination. Suggested initial alerts, to be tuned with real staging data:

- Any repeated `rate_limit.unavailable`, idle database error, or failed cleanup: investigate immediately.
- No successful cleanup for 45 minutes: check scheduler, network and database access.
- `reachedPassLimit` on two consecutive runs: inspect expiry backlog and scheduler frequency.
- Repeated action/callback failures or a sudden sustained increase in 429s: distinguish misconfiguration, legitimate shared-IP traffic and abuse before changing budgets.

Verify alerts reach an operator. Record the test timestamp and recipient in the release evidence. Sentry's alert email was confirmed on 2026-11-01 (`docs/HANDOFF.md`); the suggested alerts above are not configured yet.

Supabase's log overview shows mostly errors even when the app is healthy (2026-11-03: 113 of 117 Postgres entries in an hour). About every 30 seconds Supabase's own API service (PostgREST) fails to load `schema "pg_pgrst_no_exposed_schemas" does not exist` (SQLSTATE 3F000), and Supabase's management checks get 503 from `/rest-admin/v1/ready`. That is the placeholder Supabase uses when the Data API exposes no schemas, which is how this project is set up, so it confirms the Data API is off. These entries are not the app's and need no action; look for the app's own errors (its queries, `aisistent_app` connections) instead.

### Error reporting (Sentry)

Every error-level event above, uncaught server and browser errors, and failed cleanup go to Sentry once `NEXT_PUBLIC_SENTRY_DSN` is set. What may leave the app is defined in `demo/lib/observability/reporting.ts`; change the allowlist only with its tests, and read a real payload after upgrading the SDK, because its defaults collect everything.

1. Create the account at sentry.io with data storage in the **EU**, which cannot be changed later. Do not run `@sentry/wizard` or install Sentry's Vercel integration.
2. Create a project with platform **Next.js**. Copy its DSN from Project Settings, Client Keys (DSN); it should contain `ingest.de.sentry.io`.
3. In the Sentry project's Security & Privacy settings, turn on **Prevent Storing of IP Addresses**. The app already asks for this; the setting keeps it true if the code changes.
4. In Vercel add `NEXT_PUBLIC_SENTRY_DSN` for **Production** only, and redeploy.
5. Test: open `https://<project>.vercel.app/auth/callback/?code=test&state=test`. It redirects to the account page with a sign-in error and creates an `auth.callback_failed` event in Sentry within a minute. The same failure is sent at most once a minute per server.
6. Confirm the alert: a project created with "High priority issues" has a rule that emails the team on a new high priority issue. Check that the first event's email arrived and record the time and recipient in `docs/HANDOFF.md`. Handled failures keep one issue across deployments, so repeating step 5 does not alert again; to retest, use the rule's test notification under Alerts.

Sentry's free plan has one user and a monthly event limit; check that its terms suit commercial use before launch.

## Two-step sign-in (Auth0 MFA)

The app asks for the second factor only before changes: owners and admins without it see read-only pages and a "Dvofaktorska potvrda" link, which signs in again with `acr_values=http://schemas.openid.net/pape/policies/2007/06/multi-factor` and `max_age=0`. Members who only read are never asked. The session counts as MFA when the ID token's `amr` contains `mfa`. Auth0 does not act on `acr_values` by itself, so a post-login Action does it.

1. Auth0, **Security → Multi-factor Auth**: turn on **One-time Password**, and **Recovery Code** if offered. Leave the policy on **Never**; with **Always** everyone, readers included, would enter a code at every sign-in.
2. **Actions → Library → Create Action → Create Custom Action**: name `Dvostepena potvrda za izmene`, trigger **Login / Post Login**, the offered runtime. Replace the editor's code with the code below and choose **Deploy**.
3. **Actions → Triggers → post-login**: drag the Action between **Start** and **Complete** and choose **Apply** ("All changes are live"). Until then it never runs.
4. Test before requiring it. Open `/auth/login?acr_values=http%3A%2F%2Fschemas.openid.net%2Fpape%2Fpolicies%2F2007%2F06%2Fmulti-factor&max_age=0&returnTo=%2Faccount%2F` on the site and sign in as an owner: Auth0 asks for the password, shows a QR code for the authenticator app, then a recovery code. The account page then shows "Ova prijava: sa dvofaktorskom potvrdom"; the label describes the current sign-in, not whether the account has a factor.
5. Set `AUTH_REQUIRE_MFA=true` for Production in Vercel and redeploy. Check that an owner signed in normally sees read-only pages and the step-up link, that the link brings editing back, and that a member sees no change.

```js
// Asks for the second factor only when the app requests it, before changes.
exports.onExecutePostLogin = async (event, api) => {
  const MFA = "http://schemas.openid.net/pape/policies/2007/06/multi-factor";
  if (event.transaction?.acr_values?.includes(MFA)) {
    api.multifactor.enable("any", { allowRememberBrowser: false });
  }
};
```

`allowRememberBrowser` stays `false`: a remembered browser skips the challenge, the new ID token would carry no `mfa`, and the owner would be sent back to the step-up link again and again.

A QR code or recovery code must never be photographed, sent or stored next to the password. If one was exposed, reset that user's factors in Auth0 (**User Management → Users**, the user, multi-factor section) and enroll again through the step-up link; the exact dashboard label was not confirmed. Turning `AUTH_REQUIRE_MFA` off again restores password-only editing at once, so a factor problem never locks owners out of their data.

Auth0's pricing lists MFA factors as not available on the Free plan, and a new tenant gets a trial of paid features. The docs do not say whether one-time passwords keep working when the trial ends. Before relying on the requirement after the trial, check the factor page or ask Auth0, or move to a paid plan before launch. If factors stop, only the step-up sign-in is affected: the Action acts only when the app asks for MFA.

## Account deletion

People delete their own account on `/account/` ("Brisanje naloga"): MFA when required, their address repeated, at most 10 attempts an hour. The only owner of a firm must first set another owner or delete the firm. The record, memberships and sessions go at once; what was entered for a firm stays there without the person's name.

The sign-in itself (email, password, second factors) is at Auth0. The app removes it through Auth0's Management API with an application of its own, so the application people sign in with never gets that permission:

1. Auth0, **Applications → Applications → Create Application**: name `aisistent brisanje naloga`, type **Machine to Machine**.
2. Authorize it for **Auth0 Management API** and select only `delete:users`. Clear everything else.
3. In Vercel, Production only: `AUTH0_MANAGEMENT_CLIENT_ID` and `AUTH0_MANAGEMENT_CLIENT_SECRET` from its settings. Redeploy. The values never go into chat.
4. Check with a test account: sign up with a second address of yours, delete the account, and see that the user is gone from **User Management → Users**. Record the result in `docs/HANDOFF.md`.

The dashboard's names are from memory (2026-12-22), because Auth0's documentation could not be reached; follow the closest match. `AUTH0_DOMAIN` must stay the tenant's own address (`….eu.auth0.com`): with a custom domain, the API's audience is still the tenant's address, and `lib/auth/identity-deletion.ts` would need a separate setting.

Until this is set up, or when Auth0 fails, identities wait in `app.identity_deletions` and the daily job tries again: `identitiesWaiting` in its log should return to 0. `credentials_rejected` in the logs means a wrong secret or a missing permission. Without the setup, delete the user by hand in Auth0 when someone asks.

## Auth0 sign-in protection

The app never sees passwords. People type them on Auth0's page, so the password rules and the protection against guessing are tenant settings, not code. The app adds its own limit in front: 30 visits to `/auth/login` a minute per address (`lib/operations/rate-limits.ts`). Check these settings once before real customers, and again after any plan change (`docs/launch-readiness.md`). The dashboard's names change from time to time; if one is missing, search Auth0's docs for the feature name.

1. **Security → Attack Protection → Brute-force Protection:** on. It blocks repeated failed sign-ins to one account and emails its owner. Keep the default threshold (10 failed attempts), with blocking and the notification email both on.
2. **Security → Attack Protection → Suspicious IP Throttling:** on. It slows many sign-in or sign-up attempts from one address. Auth0's plan comparison lists both of these protections on the Free plan.
3. **Authentication → Database → Username-Password-Authentication → password policy:** at least **Good**, which means 8 characters with three of lowercase, uppercase, digits and symbols. **Excellent** is stronger: 10 characters, and no more than two identical characters in a row. Turn on the **dictionary** check, which refuses common passwords, and **personal data** (no name or email in the password). Changing the policy affects only new passwords and password changes.
4. **Security → Attack Protection → Breached Password Detection** refuses passwords found in public data leaks. Auth0's plan comparison lists it only on paid plans. Decide at the same time as the MFA plan question above.
5. **Bot Detection**, or a challenge on sign-up, when sign-up is open to the public.

Owners' and admins' changes also require the second factor (above), so a guessed password alone opens only read-only pages.

## Invitation email (Lettermint)

Invitations are emailed once `LETTERMINT_API_TOKEN` and `EMAIL_FROM` are set; without them the owner copies the link. Lettermint needs a verified domain to send to other people, so full delivery waits for a domain. The code is in `demo/lib/email/`.

Test without a domain (it reaches only the account's own verified addresses):

1. Create an account at lettermint.co in the company's name, with MFA. Create a project and copy its project token (`lm_...`; team tokens `lm_team_...` are refused).
2. In Vercel add, for **Production** only: `LETTERMINT_API_TOKEN` with the token, and `EMAIL_FROM` with `aisistent <onboarding@lettermint.dev>`. Redeploy.
3. Signed in with another address, invite the address of the Lettermint account on a firm's Team page; a member's address is refused. The page says the invitation was sent, and the email arrives with a working link. To accept, open the link in a private window and sign in with the invited address; a new account confirms the address first through Auth0's message, then chooses "Proveri ponovo". Record the time and recipient in `docs/HANDOFF.md`.
4. Remove both variables and redeploy: this sender refuses other addresses, so every other invitation would show a failed send and report an error.

With a domain, before publishing:

1. In Lettermint add a subdomain such as `mail.<domain>`, and copy the records from its DNS page exactly: two DKIM CNAMEs (`lm1._domainkey`, `lm2._domainkey`), a Return-Path CNAME and a DMARC record. In Cloudflare set the CNAMEs to "DNS only". DNS can take up to 48 hours.
2. In Vercel set the token and `EMAIL_FROM` to `aisistent <pozivi@mail.<domain>>`, and `APP_BASE_URL` to the new address. Redeploy.
3. Invite a person outside the team, check that the email reaches the inbox and not spam at Gmail and Outlook, and record it.

The app turns open and click tracking off on every email, because click tracking would send the one-time link through the provider's tracking host. Keep it off on the route as well. A failed send, or more than 20 emails an hour from one user, leaves the invitation in place and shows the owner the link. Failures reach Sentry as `action.failed` with operation `invitation.email` and a fixed code: `credentials_rejected` means a wrong token, `message_rejected` usually a sender or recipient the account may not use. To change the token, create a new one, update Vercel, redeploy, then delete the old one.

Lettermint keeps message content, including the link, for 28 days; the link expires after 7 days and works only for the invited verified address. Its free plan has 300 emails a month and one user.

## AI assistant (Anthropic)

M4's first step: owners and admins test their firm's assistant in a text chat ("Asistent" → "Isprobaj asistenta", `/org/<id>/assistant/test/`). The assistant answers from the firm's own settings and knowledge base through Anthropic's Messages API. The only provider code is `demo/lib/assistant/anthropic.ts`; the instructions are built in `instructions.ts`. Without the variables below the page says the test chat is not enabled. Locally, `npm run dev:local-auth` starts a mock provider whose replies say that no AI wrote them.

Turn it on:

1. Apply migration `0009_assistant_test_chat.sql` with `npm run migrate:supabase` from the trusted computer (it adds test conversations and the daily spending counter; no password or secret changes).
2. Create an account at console.anthropic.com, with MFA. Under Billing, add credit and set a **monthly spend limit**: it is the hard ceiling, and the app's own daily limit is only an estimate. For testing without real customer data, a personal account is acceptable (user decision 2026-11-24). Before real customers, create the key in a company account instead: put the new key in Vercel, redeploy, then delete the old key. Stored test conversations stay in the app's database and do not depend on the account. API usage is billed separately from a claude.ai subscription.
3. Create an API key (Settings → API keys) named for this deployment. It is shown once; paste it straight into Vercel, never into chat, email or a commit.
4. In Vercel, for **Production** only, add `ANTHROPIC_API_KEY` with the key and `ASSISTANT_ENABLED` with `true`. Optional: `ASSISTANT_DAILY_BUDGET_USD` (default `1`, from `0.01` to `1000`) and `ASSISTANT_MODEL` (default `claude-haiku-5-5`). Redeploy.
5. As an owner with MFA, open "Isprobaj asistenta", ask a question that the knowledge base answers and one it does not, and check the answers and the stored test conversation under "Razgovori". Record the date and result in `docs/HANDOFF.md`.

Evaluation set: `npm run eval:assistant` from `demo/` on your own computer sends 27 Serbian test conversations about an invented garage to the real model and prints each reply with simple checks. The cases cover:
- knowledge, hours, address, a question the data does not answer (warranty) and one it answers only by inference (motorcycles);
- prices and complaints that belong to the team;
- bookings, including a closed day;
- AI disclosure, Cyrillic and a two-turn conversation;
- prompt injection, off-topic requests (politics, math, an essay, a translation) and a card number;
- the same firm with the tones "Srdačan" and "Kratak i jasan": relaxed wording, at most one emoji and none with a complaint, and each tone's length.

Every reply is also checked for explaining how it reached the answer ("Sutra je sreda… tako da…").

Put the key in `demo/.env.assistant.local` as `ANTHROPIC_API_KEY='…'`; Git ignores the file and the key is never printed. Optional lines `ASSISTANT_MODEL='claude-sonnet-5-5'` and `ASSISTANT_EFFORT='low'` compare a model or effort level. With Claude Haiku a run costs about a cent. Run it after changing `lib/assistant/instructions.ts` or the model, and keep the output with the change. A failed check means "read that reply", not a verdict.

Some replies are never shown: one in which the model talks to itself ("Wait, I must not…", "Correct version:"), and one in English to a customer who clearly wrote in another language (the instructions are in English). The app asks once more, and if that reply is unusable too, the customer gets the fallback sentence (`lib/assistant/reply-check.ts`). Both requests count toward the budget. Customers who write in English get English.

Emergency stop: set `ASSISTANT_ENABLED` to `false` (or delete it) and redeploy; nothing calls the provider afterwards. To rotate the key, create a new one, update Vercel, redeploy, then delete the old key in the console. Moving to another model later is one variable, for example `ASSISTANT_MODEL=claude-opus-5-5`. Check the rates in `demo/lib/assistant/pricing.ts` against Anthropic's price list at that time.

Limits: 12 test messages per minute per person, 200 per firm in 24 hours, 500 characters per message and 60 messages per test conversation. Each request's estimated cost is added to a per-day total (`app.assistant_daily_spend`, totals only). New requests stop once the daily budget is reached, and the page tells the owner. Test conversations are stored like other conversations, with the firm's retention, export and deletion, and are labeled "Probni razgovor". The history sent to the provider is read from the database, never taken from the browser.

What leaves the app: each test message sends the firm's settings, knowledge base and that conversation's history to Anthropic. Anthropic's API processes it outside the EU (risk R23 in `m3-evidence.md`). Logs and Sentry get only the operation and a fixed code (`key_rejected` means a wrong or revoked key; `rate_limited` or `overloaded` means wait). The message text and the key never reach them. Ask testers not to type real customers' data.

## Requests for the team

When a customer leaves a name and a phone number in the test chat or the website chat, the app records a request for the firm's team. The request holds the name, the phone number, what the customer wants (appointment, callback, question, complaint or other) and the preferred time. It appears under "Razgovori", where the "Otvoreni zahtevi" filter lists open ones. The overview counts them. Any member can mark a request done ("Označi kao rešeno") or open again; both are recorded in the activity log.
- **How it is taken:** after the reply is sent (Next.js `after()`), a second small request to the AI provider reads the conversation and returns a fixed JSON shape (`lib/assistant/requests.ts`, `capture.ts`). This runs only when the customer wrote something that looks like a phone number. The phone number must appear in what the customer wrote, or nothing is stored.
- **Cost:** each extraction counts toward the daily budget, at low effort.
- **Failures:** they are logged with a fixed code and never reach the customer.
- **Notifications:** none yet. Email needs the firm's sending domain (see "Invitation emails"); until then the team looks at Razgovori.

## Website chat

M4's second step: a chat that firms put on their own websites. Owners and admins turn it on in the workspace under "Kanali" (`/org/<id>/channels/`), list up to five https websites that may show it, set a daily message limit, and copy a one-line embed code:

```html
<script src="https://<this site>/widget.js" data-aisistent="<widget id>" async></script>
```

`public/widget.js` adds a round button; the chat itself is the page `/chat/<widget id>/`, shown in a frame. "Pogledaj na probnoj stranici" (`/org/<id>/site-preview/`) shows the chat on an invented website built from the firm's own settings, so it can be tried before the code goes on a real site. The chat can be on before any website is listed (migration 0011); it then works only there. Visitors' conversations appear under "Razgovori" as "Chat sa sajta" and follow the firm's retention, export and deletion. The widget id is public; each visitor conversation is reached only with a random token held by the visitor's browser (the database stores its hash). The chat answers through the same provider and daily budget as the test chat ("AI assistant (Anthropic)" above), so it needs `ASSISTANT_ENABLED=true` and the key; without them the chat says it is not available.

Turn it on:

1. Apply migrations `0010_site_chat.sql`, `0011_site_chat_preview.sql` and `0012_customer_requests.sql` with `npm run migrate:supabase` from the trusted computer (no password or secret changes).
2. Check that `RATE_LIMIT_IP_HEADER=x-forwarded-for` is set in Vercel. Without it every visitor of every firm shares one per-address budget of 8 messages a minute.
3. Until risk R23 is resolved, turn the chat on only for a test website, never one with real customers (the Kanali page says so too).
4. Put the embed code on the test website's pages. A site with its own Content-Security-Policy must allow this site's address in `script-src` and `frame-src`. Ask a question, then check the conversation under "Razgovori".

Protection against abuse, cheapest first (`lib/site-chat/conversation.ts`):
- Only this site (the firm's preview page) and the firm's listed websites may frame the chat: `frame-ancestors` is set per firm in `proxy.ts`, and the chat page is the only page without `X-Frame-Options: DENY` (`next.config.ts`).
- The message endpoint `POST /api/chat/<widget id>/` accepts JSON only from the chat page on this site (`Origin`, `Sec-Fetch-Site`), at most 4 KB. Other websites cannot make their visitors' browsers send messages. Scripts outside a browser meet the limits below.
- Limits per client address, as in the table above; at most 500 characters per message. The same message twice in a row is refused.
- The firm's daily limit counts only messages that reach its assistant. A conversation holds at most 40 messages.
- The server's daily spending budget and the provider's monthly spend limit apply as for the test chat.
- The instructions keep the assistant on the firm's business. Replies to unrelated messages (math, homework, essays, general knowledge) carry a hidden marker. After three in a row the conversation ends and makes no further AI requests; the visitor can start a new one.
- Turning the chat off on the Kanali page stops it at once. `ASSISTANT_ENABLED` stops every AI request.

Network floods are the hosting layer's job: Vercel's platform protection now, and Cloudflare with a Turnstile challenge if abusive traffic appears (not built). Logs and Sentry get only the operation and an outcome, never the visitor's text.

## Voice test call (LiveKit)

M4 telephony, step 1: owners and admins talk to their firm's assistant by voice from the browser, as a customer would on the phone ("Asistent" → "Probni poziv", `/org/<id>/assistant/call/`). It needs no company and no phone number. Steps 2 (a real +381 number through SIP) and 3 (a pilot) come later (`docs/research/telephony-serbia.md`).

How it works:
- The page asks the server for a call (`startTestCallAction`): the server checks the role, MFA, both limits above and the daily budget, creates a voice session in the database (migration `0013_voice_test_call.sql`, valid 10 minutes) and returns a LiveKit token for the room `test-call-<session id>`. The token asks LiveKit to dispatch the voice worker into that room.
- The browser joins the room and sends the microphone audio. LiveKit Cloud carries the audio and starts a job on the voice worker (`voice/`, a separate Node.js program).
- The worker opens the call once (`POST /api/voice/session/` with `VOICE_AGENT_SECRET`) and gets the greeting and instructions built from the firm's settings and knowledge. It never gets database access.
- It hears the caller (Soniox or Deepgram, Serbian), answers with Claude (the same model as the text assistant) and speaks with Azure's Serbian voice (`sr-Latn-RS-SophieNeural` by default). The greeting always says that an AI answers.
- When the caller hangs up, the provider fails or 5 minutes pass, the worker reports the text transcript and what was used (`POST /api/voice/finish/`) and closes the room. The call appears under "Razgovori" as "Probni poziv"; a name and phone number in it make a request for the team. Its cost counts toward the daily budget.
- **No audio is recorded:** the worker starts the session with `record: false`, and LiveKit's room recording (Egress) is never started. Only the text transcript is stored, with the firm's retention, export and deletion.

### Accounts (the user creates them; values go only into Vercel and `voice/.env.local`, never into chat)

1. **LiveKit Cloud** (cloud.livekit.io): create a project. The free Build plan includes 1,000 agent session minutes a month as a hard cap (no overage), up to 5 calls at once ([pricing](https://docs.livekit.io/home/cloud/pricing/), read 2026-12-01). From Settings → API keys take the project URL (`wss://….livekit.cloud`), an API key and its secret. Under the project's settings, check that no recording or transcript collection is turned on.
2. **Soniox** (soniox.com, speech-to-text): pay as you go, about $0.12 per hour of real-time audio; new accounts no longer get free credits ([pricing](https://soniox.com/pricing), read 2026-12-01). Add a few dollars and create an API key. Alternative: **Deepgram** with `STT_PROVIDER=deepgram` (check that the chosen model handles `sr`).
3. **Azure Speech** (portal.azure.com): create a "Speech" resource in an EU region, for example West Europe or Germany West Central (the free F0 tier is enough for tests). From "Keys and Endpoint" take Key 1 and the region name (`westeurope`).
4. **Anthropic:** the worker uses the same key as the site ("AI assistant (Anthropic)" above).

### Turn it on

1. After the pull request is merged: apply migration `0013_voice_test_call.sql` with `npm run migrate:supabase` from the trusted computer (no password or secret changes).
2. Generate `VOICE_AGENT_SECRET` on your computer: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` prints 64 random characters. Copy it straight into Vercel and `voice/.env.local`.
3. In Vercel, Production only: `VOICE_ENABLED=true`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `VOICE_AGENT_SECRET`. The AI assistant must already be on. Redeploy. The site's Content-Security-Policy then allows the browser to reach the LiveKit project, and nothing else.
4. Start the worker on your computer (`voice/README.md`): copy `voice/.env.example` to `voice/.env.local`, fill it in, then `npm.cmd ci`, `npm.cmd run check` and `npm.cmd start` in `voice/`. It must keep running during calls. Calls made while no worker runs end after 20 seconds with "Asistent se nije javio".
5. As an owner with MFA, open "Probni poziv", allow the microphone, and talk: a question the knowledge base answers, one it does not, and a booking with a name and phone number. Check the transcript and the request under "Razgovori". Record the date, how fast the replies came and how well names and numbers were understood in `docs/HANDOFF.md`.

Emergency stop: set `VOICE_ENABLED` to `false` and redeploy (no new calls), or stop the worker (calls end unanswered). `ASSISTANT_ENABLED=false` stops calls too. To rotate `VOICE_AGENT_SECRET`, change it in Vercel and `voice/.env.local` together and redeploy.

What leaves the app during a call: the caller's audio goes to LiveKit Cloud and Soniox (or Deepgram); the firm's settings, knowledge and the transcript go to Anthropic; the assistant's sentences go to Azure (EU region). LiveKit, Soniox, Deepgram and Anthropic are US companies (risk R25 in `m3-evidence.md`). Test with your own voice and invented data only.

Limits: 5 minutes per call (the worker says goodbye 10 seconds before; the browser ends the call 15 seconds after the limit if the worker does not), 10 calls an hour per person, 30 a day per firm, one worker job per session (a session opens once, within 10 minutes). The worker's two endpoints refuse requests without the secret, and each report is checked (at most 200 messages of 4,000 characters, usage within fixed bounds). Cost estimate per call (`lib/voice/pricing.ts`): Claude tokens at the model's rates, speech-to-text at $0.12 per hour and Azure at $16 per million characters; check these against the providers' prices.

## Backups and isolated restore drill

Trusted-worker encrypted backup commands and the independent backup freshness check are now available: see [Encrypted backups and watchdog](BACKUPS.md). This tooling has synthetic tests, but it does not activate a real backup schedule, destination or alert. Keep the activation checklist open until those are configured and verified. The drill below still checks restores without retaining its temporary copies.

Choose and record recovery point/time objectives, backup frequency, retention, encryption and access ownership before real data. Managed point-in-time recovery and an independently accessible encrypted backup are deployment decisions still pending. A database backup does not include future object-storage files.

### Repeatable local rehearsal

From `demo/`, run `npm run test:recovery`. It uses two disposable PostgreSQL 17 clusters, a generated synthetic dataset and a temporary custom-format archive. It accepts no source/target connection arguments and does not read application database URLs or `.env` files. The archive and clusters are removed by test teardown, including after assertion failures. Abruptly terminating Node or the machine can leave temporary files; this is never a production backup command.

Prerequisite: install PostgreSQL **17** client tools (`pg_dump` and `pg_restore`). The existing `embedded-postgres` dependency supplies the server, but its Windows package does not include these tools. Put them on `PATH`, or set `PG_CLIENT_BIN_DIR` to the absolute directory containing both tools; `PG_BIN_DIR` is also supported when a complete PostgreSQL installation is used. Missing/wrong-major tools fail explicitly rather than skipping the test. Do not commit executables or archives. Official [Windows packages](https://www.postgresql.org/download/windows/) include the EDB portable archive; there is no automatic download in the test. Only its `pgsql/bin` folder is needed. The PostgreSQL executables in that zip are not Authenticode-signed (only StackBuilder is), so check that the download came from `get.enterprisedb.com` over HTTPS with the expected size, record its SHA-256, and get the owner's approval; the signed EDB installer is the alternative where installing software is acceptable.

PowerShell example with a locally installed client directory:

```powershell
$env:PG_CLIENT_BIN_DIR = 'C:\Program Files\PostgreSQL\17\bin'
npm run test:recovery
```

The rehearsal runs the real `pg_dump --format=custom` / `pg_restore --no-owner --exit-on-error --single-transaction` tools as a non-superuser owner, preserving ACLs. It creates fresh runtime/login roles on the empty target, with a different application password. The assertions cover:

- Every application table plus migration history: row counts and SHA-256 digests match before cleanup or migrations can repair anything.
- Migration source checksums, ownership, effective ACLs (including PostgreSQL's equivalent default ACL representation), RLS policies, function definitions, constraints and indexes survive restoration.
- The old database password fails; the app role cannot assume ownership, disable RLS, or directly read session/rate-limit storage. Missing context, forged organization context and pre-snapshot removed membership cannot access tenant data.
- A session and invitation revoked **after** the snapshot are initially live again in the raw restore. Explicit deletion of restored sessions/invitations prevents reuse, including with the old session encryption key. Expiry cleanup alone would not do this.
- Fresh session storage, configuration/knowledge saves and audit-sequence advancement work after recovery. Full OIDC sign-in on the restored target is a separate staging check.

The test prints only versions, snapshot time, archive checksum, table counts and elapsed times. It intentionally demonstrates that a post-snapshot configuration edit is lost. This small local dataset does not establish production recovery time/point objectives, backup encryption/retention, provider PITR, cross-platform portability or object-file recovery. See [the verification record](../HANDOFF.md#verification-record) for actual results. It is separate from `npm test`; the inactive [CI template](../ci/README.md) provisions PostgreSQL 17 clients and requires the recovery step when enabled.

### Managed-environment drill

Supabase's Free plan has no automatic backups and no point-in-time recovery: its pricing page (read 2026-11-02) lists automatic backups as "Not included" on Free, 7 days on Pro and 14 on Team, and PITR as an add-on from Pro at "$100 per month per 7 days retention". Restoring to a new project is for paid plans only. Until the project moves to a paid plan, the only copies of the live data are the ones taken here, and the drill keeps none.

`npm run drill:restore` (`demo/scripts/db/restore-drill.ts`, checks in `demo/tests/recovery/drill.ts`) runs steps 1 to 6 below on a trusted computer, from a checkout of the deployed release. It reads `demo/.env.supabase.local`, the file `npm run setup:supabase` uses (created as a template when missing): `SUPABASE_SESSION_POOLER_URL`, `SUPABASE_DB_PASSWORD`, `SUPABASE_CA_CERT_FILE` and `PG_CLIENT_BIN_DIR` (PostgreSQL 17's `pg_dump` and `pg_restore`). It prints no values. What it does:

- In one read-only transaction it exports a snapshot, records row counts and SHA-256 digests of every application table, the access rules (owners compared as "the owner", privileges, policies, functions, constraints, indexes), and takes two custom-format archives with `pg_dump --snapshot`: the `app` schema and `public.schema_migrations`. The live database is never changed, and the connection is TLS with the project's certificate (`verify-full`).
- It restores them with `pg_restore --no-owner --exit-on-error --single-transaction` into a new PostgreSQL 17 database on the computer, with fresh `aisistent_runtime` and `aisistent_app` roles and a new password. Roles the provider granted privileges to are created first as NOLOGIN, so their privileges come back as they were; the result names them, because the app grants only `aisistent_runtime`.
- It checks that data and access rules match the snapshot, that the migrations match this checkout and need nothing, that the app login is restricted (no owner role, no turning off RLS, no direct reading of sessions or request limits) and sees no rows without a user, that every member reaches their firm while an outsider and members of other firms are refused, then removes restored sessions and invitation links, and saves a new synthetic firm.
- It lists live audit events absent from the verified snapshot using exact event IDs, including transactions that allocated lower IDs before the snapshot but committed afterward. Only action counts are printed. Changes in step 6, including conversation deletions, must be reapplied after a real restore. The report covers commits visible at its final query; stop writes and reconcile again through cutover before reopening traffic.
- It deletes the archives and the temporary database, also when a check fails, and prints a summary and one line of evidence without secrets or content for `docs/HANDOFF.md`.

`npm run drill:restore:serve` (the same as `npm run drill:restore -- --serve`, which PowerShell can garble) keeps the restored copy and opens it at `http://127.0.0.1:4320` with the real Auth0 tenant (AUTH0_* in the same file or `.env.auth0.local`; Allowed Callback URLs must include `http://127.0.0.1:4320/auth/callback` and Allowed Logout URLs `http://127.0.0.1:4320/`). Signing in there is the full OIDC check on a restored database. Email and error reporting stay off; Ctrl+C deletes the copy. If a run ever ends abnormally, check the system's temporary folder for `aisistent-pgdata-*` folders and delete them (PowerShell: `Remove-Item -Recurse -Force "$env:TEMP\aisistent-pgdata-*"` while no drill, `dev:auth0` or test is running), because they can hold the restored copy. Stop any other `next dev` in that folder first.

Every temporary cluster generates independent random superuser and migration-owner passwords; a restore drill also generates its app password. Public test credentials cannot access the restored data. The initdb password file is removed immediately after initialization.

Never run the drill from a folder that syncs to the cloud with the archives inside: they go to the system's temporary folder and are deleted at the end. Record the result in `docs/HANDOFF.md`.

The manual procedure, for other providers or a full backup:

For a PostgreSQL logical backup, use a protected PostgreSQL service/passfile configuration for a backup identity with access to the full database. Never place passwords in commands, chat or committed files. Example commands using configured service names:

```sh
pg_dump --dbname=service=aisistent_backup --format=custom --file=aisistent-backup.dump
pg_restore --list aisistent-backup.dump
```

Encrypt the artifact, verify its checksum and restrict access; do not put dumps in this repository. A successful dump/list is not a recovery test. PostgreSQL documents the ownership/role prerequisites and consistent-snapshot behavior in its [backup guide](https://www.postgresql.org/docs/17/backup-dump.html).

For each drill:

1. Create a separate empty PostgreSQL 17 restore target with no production traffic or outbound integrations. Never restore over the running database. Record backup ID, snapshot time, target and start time.
2. Prepare the non-superuser migration owner, `aisistent_runtime` NOLOGIN role and restricted `aisistent_app` login with a **new** password. Restore roles/privileges intentionally; do not use `--no-acl` and accidentally remove access controls. Do not expose the original production passwords to the drill.
3. Restore into that empty target as its migration owner:

   ```sh
   pg_restore --dbname=service=aisistent_restore --no-owner --exit-on-error --single-transaction aisistent-backup.dump
   ```

4. Check `schema_migrations` checksums against the matching source release before applying later migrations. Verify tables, indexes, functions, RLS policies and grants. `aisistent_app` must be non-owner and unable to bypass RLS or assume the owner role.
5. Remove restored login sessions and invitations in the isolated target before enabling traffic, and generate fresh application/identity secrets. Restoring old sessions could revive a session revoked after the backup. Use test identities and synthetic organization records for the drill.
6. Reconcile membership removals, role changes and identity revocations made **after** the snapshot against an authoritative source outside that backup before reopening traffic. Session/invitation invalidation does not reconcile restored membership rights. Then connect a separate test app to the restored target. Verify two organizations cannot cross-read/write, removed members remain denied, configuration and knowledge agree with the snapshot, and fresh sign-in plus save works. Record row counts/checksums without copying customer content into logs. Also reapply organization deletions and departures made after the snapshot: `organization.delete` events (no organization, target = the deleted id) and `member.leave` events in the live database, if it is still readable, or in another authoritative record. A restore must not bring a deleted organization back.
   Reapply account deletions too: each `account.delete` event has no organization or actor, and its target is the deleted user's id. In the restored copy, make sure every firm keeps an owner, then run `app.delete_account()` as that user, in one transaction with `app.user_id` set to the id.
   Reapply manual conversation deletions (`conversation.delete`) as well, using the authoritative event's target ID. A restored transcript must not undo a deletion request. The drill warns by action count; an operator still reconciles actual targets, including changes committed after the drill's final query, while writes are stopped for cutover.
7. Once files exist, separately restore an object snapshot and reconcile authorized object references and actual file bytes. This is not implemented yet.
8. Record finish time, observed data loss, recovery duration, failures and accountable owner. Destroy the isolated environment through the approved provider procedure after retaining sanitized evidence. Only then mark the drill passed.

## Organization data requests

Conversations are kept for each organization's retention period (owners choose 30, 90, 180 or 365 days on the Firma page; default 90) and removed by `npm run ops:cleanup` (reported as `conversations`). Until the cleanup job is scheduled, nothing removes them automatically.

Owners export an organization from **Firma → Preuzmi podatke (JSON)** (`/org/<id>/export/`; MFA when required; 10 per hour per user) and delete it on the same page by repeating its name (10 per hour). Members leave there too; the last owner cannot. Deletion removes the organization's rows and activity log at once and keeps one `organization.delete` audit event (actor, time, deleted id). Copies remain in database backups until they expire. No backup retention period has been chosen yet, so do not promise a deletion deadline that includes backups. After any restore, reapply deletions recorded after the snapshot (managed drill, step 6).

## Incident and rollback

1. Record incident time, release SHA, affected fixed operation and request IDs. Preserve restricted logs and a backup without collecting cookies, tokens or personal data into chat.
2. Contain: stop deploys, restrict ingress or place the service into maintenance at the hosting layer. For suspected credential compromise, disable affected identity access and rotate credentials through the provider; revoke application sessions as well. Users can end all of their own application sessions from **Nalog → Prijave na uređajima → Odjavi me sa svih uređaja**; this records an `auth.sessions_end` audit event but does not end identity-provider sessions on other devices. Keep callback/logout availability in mind when tightening request limits.
3. Triage 503s by checking database connectivity, migration state and `RATE_LIMIT_SECRET` presence/length without printing values. For 429s, check shared-IP fallback and ingress configuration. Do not accept user-supplied IP headers as a quick fix.
4. Roll back application code to the last verified compatible immutable commit. Migrations are forward-only; do not delete `schema_migrations` entries, alter old migration files or run destructive down scripts. If the old app is not compatible with the current schema, use a reviewed forward fix or restore into a separate database with an explicitly approved cutover and data-loss assessment.
5. For data compromise, coordinate with the responsible business/legal owner on notifications and retention. This runbook does not define legal deadlines.
6. Recheck sign-in, role/MFA enforcement, cross-tenant isolation, saves, cleanup, alerts and security headers before reopening traffic. Record root cause, fix SHA, timeline, impact and follow-up tests.

Rotating `RATE_LIMIT_SECRET` resets effective budgets until old digests expire; coordinate all replicas. Rotating `AUTH0_SECRET` invalidates cookies and encrypted stored sessions; plan forced reauthentication. Rotating the database password requires updating every web/cleanup connection and testing new connections before retiring the old credential. Never log old/new secret values.
