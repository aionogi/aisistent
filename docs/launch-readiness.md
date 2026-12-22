# Launch readiness

Updated: 2026-12-22.

This is the checklist for opening the site to the public and to real customers. The user requested it on 2026-12-07. Each item has a status, the evidence, and the next step with its owner:

- **agent:** code in this repository;
- **user:** accounts, dashboards and decisions;
- **lawyer:** legal texts and confirmations.

Statuses:

- **Done:** built and checked.
- **Partial:** some of it exists; the gap is named.
- **Missing:** not built.
- **Later:** deliberately not needed yet; the trigger is named.

The site is a prototype, so it is hidden from search engines on purpose (`robots: noindex, nofollow` in `demo/app/layout.tsx`). Some items below wait for the decision to publish. They also need a domain, which the user buys only when the project is ready to publish (Lettermint in `CLAUDE.md`). Payment gates are separate, in [security-and-billing.md](architecture/security-and-billing.md#paid-launch-acceptance-gates).

## Before real customers (blocking)

| Item | Status | Evidence | Next step (owner) |
| --- | --- | --- | --- |
| Privacy policy page | Draft for the lawyer (2026-12-07) | No page and no footer link. It must name what each firm and each of its customers sends, and where: Supabase (Frankfurt), Auth0 EU, Vercel, Anthropic (US, R23), voice providers (R25), Sentry and Lettermint. It also needs retention periods (per firm, checkpoint 13), export and deletion (checkpoint 8), and the controller and processor roles. The user keeps the draft and its data inventory outside this public repository. | Draft under Serbia's Law on Personal Data Protection, before real customer data (lawyer). Then add `/privatnost/` and footer links (agent). |
| Terms and conditions page | Draft for the lawyer (2026-12-07) | No page. It must cover the AI disclosure (the assistant always says it is AI), that firms are responsible for their knowledge base, limits, suspension and the end of service. Prices come with M5. The user keeps the draft outside this public repository. | Draft (lawyer). Then `/uslovi/`, plus an "I accept" step when a firm is created (agent). |
| Data processing agreement for firms | Draft for the lawyer (2026-12-07) | Firms are controllers of their customers' data, and aisistent processes it for them (R20, R23). The draft, with security measures, subprocessors and a notice firms give their customers, and the open questions are with the user, outside this public repository. | Template from the lawyer, accepted when a firm is created (lawyer, then agent). |
| Deleting your own account | Done in the app; Auth0 to set up | On `/account/` since 2026-12-22 (migration 0014): the record, memberships and sessions go at once, the only owner of a firm is refused, and a firm keeps its data without the person's name. Database, unit, HTTP and recovery tests cover it. The sign-in at Auth0 waits in a queue until its small application exists. | Merge and apply migrations 0014 and 0015, then create the Auth0 application and try it with a test account (user, runbook "Account deletion"). |
| Session token not in local storage | Done | The sign-in session is Auth0's encrypted `__session` cookie: `HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS (`lib/auth/auth0.ts`). The SDK's endpoint that would hand an access token to browser code is turned off, and an end-to-end test checks it. App code never uses `localStorage`. `sessionStorage` holds three things: the demo's example draft (no account data), the website chat's per-conversation token (it opens only that visitor's conversation), and whether the widget is open. | None. Keep tokens out of browser storage (agent). |
| Admin checks on the server, not only in the browser | Done | The browser only hides controls. The server decides every action: database functions check the caller's membership and role (`app.require_owner()` and the editor checks), with row-level security, and the Server Actions refuse read-only sessions. End-to-end tests prove refusals for members, removed members, other firms and sessions without MFA (`tests/e2e/login.test.ts`). | Keep a refusal test with every new action (agent). |
| Rate limit on dashboard sign-in | Done in the app; Auth0 to confirm | Before the identity SDK runs, `proxy.ts` limits `/auth/login` to 30 a minute per address and `/auth/callback` to 60 (`lib/operations/rate-limits.ts`). Every POST also has per-address and per-user budgets. The user set `RATE_LIMIT_IP_HEADER` in Vercel on 2026-11-29, so each visitor has their own budget (R4). Passwords are typed on Auth0's page, so Auth0's own protection is what stops guessing. | In Auth0, confirm that Brute-force Protection and Suspicious IP Throttling are on (user, runbook "Auth0 sign-in protection"). |
| Password strength | To confirm in Auth0 | The app never sees passwords: sign-up and sign-in happen on Auth0's page, which enforces the database connection's password policy. Editing also requires a second step (`AUTH_REQUIRE_MFA=true`). | Set the password policy in Auth0, and its dictionary and personal-data checks (user, runbook "Auth0 sign-in protection"). Breached-password detection is on Auth0's paid plans only; decide before launch (user). |
| Secrets off the frontend | Done | The browser receives only `NEXT_PUBLIC_SENTRY_DSN` (public by design) and Vercel's environment name and commit. No keys are in client bundles; `.env*` files are never committed. Provider keys live only in Vercel and in `voice/.env.local`. | Check again whenever a `NEXT_PUBLIC_` variable is added (agent). |
| Force HTTPS | Done | Vercel redirects HTTP to HTTPS. Production sends `Strict-Transport-Security` (`next.config.ts`), and cookies are `Secure` on HTTPS. | When a domain is added, keep Cloudflare DNS-only, or "Full (strict)" if proxied (user). |
| Spam protection | Partial | Every POST and `/auth/*` route has rate limits. The public website chat has per-address, per-firm and per-conversation limits, repeat and off-topic handling, and daily spend caps (R24). The help chat on the home page has prepared answers and no server. There is no contact or lead form, so nothing else takes anonymous input. Auth0's sign-up page has no bot check. | Turn on Auth0 Bot Detection, or a challenge, when sign-up opens to the public (user). If a contact form is added, give it a server rate limit and a honeypot or Cloudflare Turnstile (agent). |
| Cookie consent banner | Later | Today's cookies are strictly necessary or functional: the sign-in session, Auth0's transaction cookies during sign-in, and `aisistent_last_org` (only an organization id, so the right firm opens). No analytics, ads or third-party cookies. | Needed as soon as analytics or any non-essential cookie is added (see Analytics). The lawyer confirms the wording of the cookie notice in the privacy policy (lawyer). |

## Before public launch (search, sharing, measurement)

| Item | Status | Evidence | Next step (owner) |
| --- | --- | --- | --- |
| Meta titles and descriptions | Partial | Every page has a Serbian title. Only the root layout has a description, and all pages are `noindex`. | At launch, write descriptions for the public pages (home, privacy, terms) and remove `noindex` only from those (agent, with the user's wording). |
| Social preview image | Missing | No `og:` or `twitter:` tags and no `opengraph-image`. A shared link shows no picture. | Design a 1200×630 image (logo, headline) and add Open Graph tags. Design proposal 6 (agent, after the user approves). |
| Favicon | Done | `app/icon.svg` for modern browsers. Added on 2026-12-07 from the same logo: `app/favicon.ico` (16, 32 and 48 px) for older browsers, and `app/apple-icon.png` (180×180, square, because iOS rounds the corners itself). The build links all three, and they skip the request proxy like `icon.svg`. | None. |
| `sitemap.xml` and `robots.txt` | Later | Both return 404. Correct while the whole site is `noindex`. | At launch, add `app/robots.ts` (allow the public pages, disallow `/org/`, `/app/`, `/account/`, `/auth/`, `/api/`, `/chat/`, `/invite/`), and `app/sitemap.ts` with the public pages and the real domain (agent). |
| Analytics | Later | Decided on 2026-10-28: PostHog EU, public pages only, after cookie consent, never session recordings in workspaces (`docs/architecture/m3-platform-options.md`). Not set up. | Choose between PostHog with a consent banner, or cookieless analytics on the public pages, which needs no banner (user). Then add it with the CSP change (agent). |
| One clear call to action | Done | Since 2026-12-07 the home page has one main button, "Isprobajte demo", with the same words in the header, the hero and the closing section. Everything else is a text link: onboarding, the demo workspace, "Kako radi?". The two extra buttons in the channels section are gone. The redesign of 2026-12-22 keeps the rule, with the same azure button in all three places. See the One Main Action Rule in `demo/DESIGN.md`. | At launch, change the main action to sign-up everywhere at once (agent). |
| Custom 404 page | Done | `app/not-found.tsx` (Serbian, links home and to the account), plus `app/error.tsx` and `app/global-error.tsx` (checkpoint 11). | None. |
| Broken links | Done | Checked on 2026-12-07: a rendered crawl of 11 pages (home, demo workspace and its 3 sections, onboarding and its 4 steps, `/app/`) found no broken links and no browser console errors. Every anchor on the home page has its target, and there are no external links. The redesigned home page (2026-12-22) has the same links, plus `/workspace/?primer`, which loads the demo example. | Repeat after page changes, and against the live site before launch (agent). |
| Form validation | Done | Onboarding and workspace forms validate in the browser (`lib/workspace/validation.ts`), with Serbian errors and `aria-invalid` (checkpoint 12). The save action checks the whole draft's shape and limits again on the server (`parseDraft`), and URL imports check the address. The public chat endpoint refuses bodies over 4 KB before the AI is called. | Keep server checks with every new form (agent). |
| Alt text on images | Done | No `<img>` on any page; graphics are CSS and inline icons. Every lucide icon must have `aria-hidden="true"` or an `aria-label`, and unit tests enforce it. | Give every future image a meaningful `alt`, or `alt=""` if decorative (agent). |
| Compress images | Done | No raster images. Fonts are subset `woff2`, and the home page weighs 247 KiB in total. | Serve future images through `next/image` as WebP or AVIF (agent). |
| Page loading speed | Done locally | Lighthouse 13.6, mobile, local production build. Before (2026-12-07): home 100, demo workspace 85, onboarding 84; on phones the content jumped by CLS 0.20 and 0.19 while the draft loaded. Two causes, both fixed: the phone header row stretched while the page was short, and the setup card and the "Korak N od 5" line appeared late. After the fix: home 99, workspace 92, onboarding 91; CLS 0.025 on all three; LCP 1.1 s, 2.8 s and 3.1 s. Home after the redesign (2026-12-22, Lighthouse 13.7): 95 on mobile (LCP 1.1 s, CLS 0.006) and 100 on desktop. | Measure the live site after deploying (user, or the agent with access). |
| Color contrast | Done | Lighthouse accessibility 100 on the home page, workspace and onboarding. impeccable flagged one low-contrast mark, which is decorative and hidden from assistive technology. | Keep checking new colors against AA (agent). |
| Mobile friendly | Done | No horizontal scrolling at 320, 360, 390, 412 and 768 px (home), or on an iPhone 13 (home, workspace, onboarding); a responsive layout from checkpoint 12; a mobile Lighthouse run. Since 2026-12-07, "Pomoć" is a 52 px round icon button on phones. On screens up to 370 px the header button hides, so the menu button stays in view; the same button sits just below in the hero. | None. |
| Accessibility | Done | A pass over every page (checkpoint 12): skip link, focus, labels, live regions, `lang="sr-Latn"`, and Lighthouse 100 on the measured pages. Lighthouse found one mismatch: the home page card "Telefonski asistent" had an `aria-label` that did not match its visible text, which confuses voice-control users. Fixed on 2026-12-07: the label is gone, so the link's name is its visible text, "Telefonski asistent Isprobajte simulaciju". Lighthouse's check now passes. | None. |

## Audit results (2026-12-07)

Everything ran here against a local production build (`next start`); the live site cannot be reached from the agent's network.

- **Lighthouse 13.6, mobile emulation**

  | Page | Performance | Accessibility | Best practices | SEO |
  | --- | --- | --- | --- | --- |
  | Home | 100 | 100 | 100 | 60 (noindex, intended) |
  | Demo workspace | 85 | 100 | 100 | 60 |
  | Onboarding | 84 | 100 | 100 | 60 |

  Lighthouse does not score 404 pages. Back/forward cache is off because pages are `no-store`, which is intended for signed-in pages.

- **impeccable 4.10 on the rendered pages**
  - Home: 34 warnings and 6 advisories. The two largest groups:
    - text from 8 to 11 px (28 findings), mostly in the illustrated phone and workspace mockups, but also real text: the note under the hero buttons, the notes under the channels and the workspace preview, the closing note, and the footer's "Na vrh";
    - cards inside cards (3), numbered section labels "01–03", one colored glow, three single words left alone on a last line, and a 108-character line in the questions section.
  - Demo workspace: an icon tile stacked above a heading, and a card inside a card.
  - Onboarding: no findings.
- **impeccable on the source:** 509 advisories, almost all values that are not in `demo/DESIGN.md`:
  - 223 font sizes, 202 colors, 77 radii;
  - 6 font warnings: Georgia on the invented preview site, which is intentional, and the monospace stack for codes;
  - 1 thick colored left border on error notices (`forms.module.css`).
- **Rendered crawl:** no broken internal links, no console errors, no horizontal overflow on a phone.
- **Not run:**
  - the Figma MCP, because its server could not connect from this environment;
  - the "taste" and Emil Kowalski skills, which are not installed here (impeccable's command-line tool ran instead).

## Design proposals

The user asked on 2026-12-07 to hear the design proposals before any are applied, then chose 1, 2 with 3, 4, and 5 with 7 the same day. They are applied; 6 waits for the legal texts. The results are under "After the design changes" below.

1. **One main action on the home page.** Today the buttons read:
   - "Isprobaj demo";
   - "Upoznajte aisistent";
   - "Započnite podešavanje" (dark, the only button not in the brand blue);
   - "Pogledajte demo";
   - "Podesite svog asistenta";
   - "Otvorite demo radni prostor";
   - "Isprobajte aisistent".

   Proposal: one primary action with the same words and color everywhere. Until public sign-up exists, "Isprobajte demo" goes to the demo section. "Prijava" stays a quiet link. Other links become text links, not buttons. At launch, the primary action becomes sign-up.
2. **No jump when the workspace loads.** Make the loading state the same shape as the page, or render a real firm's page on the server, so the content does not move (CLS from 0.2 to under 0.1).
3. **Bigger small text.** Raise real text from 10–11 px to at least 13–14 px. In the mockups, keep the miniature look but nothing under 10 px.
4. **The "Pomoć" button on phones.** Make it a round icon button on narrow screens, or show it only after the first screen, so it does not cover the hero.
5. **Fewer generic patterns flagged by impeccable:**
   - drop the "01/02/03" labels;
   - replace the colored glow on the orb with a neutral shadow;
   - flatten the cards nested inside cards;
   - put the setup card's icon beside its heading;
   - use `text-wrap: pretty` to avoid one word alone on a line;
   - give the answers in the questions section a maximum width of about 70 characters.
6. **Social preview image and footer links.** A 1200×630 image in the site's style, and footer links "Privatnost" and "Uslovi korišćenja" once the texts exist.
7. **Design tokens.** Bring colors, font sizes and radii into the scales of `demo/DESIGN.md`, so new pages stop adding new values. This is cleanup with no visible change.

## After the design changes (2026-12-07)

These checks ran on a local production build:

- **Lighthouse, mobile:** home 99 / 100 / 100 / 60, workspace 92 / 100 / 100 / 60, onboarding 91 / 100 / 100 / 60 (performance / accessibility / best practices / SEO). CLS is 0.025 on each.
- **Layout shift with 4× CPU slowdown and a slow network** (Playwright, a 412 px phone):
  - workspace 0.204 → 0.025, onboarding 0.193 → 0.025;
  - what is left is the footer moving down as the page fills.
- **impeccable on the rendered pages:**
  - home 40 → 16 findings; all of them are inside illustrations, at 10–11 px, or nested frames that draw a window or a chat bubble;
  - workspace 2 → 0; onboarding 0.
- **impeccable on the source:** 509 → 435 advisories; colors outside `DESIGN.md` went from 202 to 147.
- **Not changed:**
  - the illustrations' own frames (the browser window in the first step picture, the preview bubble in the transcript, the dashboard miniature), which draw real objects;
  - the error summary's red side bar in forms;
  - the colors that appear only once.

## Changes since the legal drafts

The drafts for the lawyer describe the app as of 2026-12-07. Add a line here in the same change whenever stored data, retention, a provider or its region, a cookie or a security measure changes, so the user can pass it to the lawyer.

- **2026-12-22, deletion of a person's own account.** People can delete their account on the account page. Name, address, memberships and sessions go at once. What they entered for a firm stays with the firm, without their name. One event with a random id remains, so a restored backup can be corrected. The sign-in at Auth0 is removed after that; until its setup is finished it waits, together with its Auth0 user id.
- **2026-12-22, activity log.** Events are now deleted after 365 days; before, they were kept without a limit. The lawyer should confirm the period.
