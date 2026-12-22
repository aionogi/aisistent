# Development handoff

Updated: 2026-12-22.

## Current objective

**Handover to a colleague (2026-12-22).** A colleague takes over the user's part: accounts, dashboards, merges and migrations. This is where things stand and what comes next.

Where we stopped:
- **Live site:** `https://aisistent-jsxx.vercel.app`, from `main` (PR [aionogi/aisistent#11](https://github.com/aionogi/aisistent/pull/11), the redesign). Supabase has migrations up to 0013.
- **Waiting on the branch `claude/vigilant-ritchie-jsovjx`, no pull request yet:** account deletion (migration 0014) and a 365-day activity log (migration 0015). See "Account deletion and activity log retention" in the verification record.
- **Voice test call:** the code is on the live site but off. No provider account exists and no real call has been made.
- **Legal drafts:** with the user, in `pravni-nacrti.zip`, never in this public repository. Nobody has sent them to a lawyer yet, as far as this record shows.

Access the colleague needs first (the user arranges it): the GitHub repository, the Vercel project `aisistent-jsxx`, the Supabase project, the Auth0 tenant, Sentry, and the Anthropic key's account. For migrations, also the database owner values that `npm run migrate:supabase` reads on a trusted computer (runbook "Migrations"). Keys never go into chat.

Next steps, in order:
1. **Merge this branch** (ask the agent to open the pull request), then run `git pull`, `npm.cmd ci` and `npm.cmd run migrate:supabase` in `demo/`. Until then the account page hides the deletion section and the cleanup works as before.
2. **Voice accounts** (runbook "Voice test call (LiveKit)"): LiveKit Cloud (free Build plan), Azure Speech (free F0, EU region), Soniox (a few dollars). Then the five Vercel variables, a redeploy, `voice/.env.local`, and `npm.cmd ci`, `npm.cmd run check`, `npm.cmd start` in `voice/`.
3. **First real call.** Use your own voice and invented data. Write down how fast the replies come and how well names and numbers are understood. This decides whether step 2 of telephony is worth starting.
4. **Auth0, one visit for three things:**
   - an owner still gets the second sign-in step; the factors may have been a trial feature until about 2026-11-19 (R2);
   - password policy and attack protection (runbook "Auth0 sign-in protection");
   - the small application that removes deleted people's sign-in (runbook "Account deletion").
5. **Legal drafts to a lawyer** (R23, R25, R26), together with "Changes since the legal drafts" in [launch-readiness.md](launch-readiness.md).

Before real customers: backups (R7, another person handles them), the lawyer's answers, a company Anthropic account, a paid Vercel plan. A +381 number needs a company. After a pilot: prices and payments (M5), a domain, the public launch.

What the agent can do without accounts: the legal pages once approved, the social image, the sitemap and robots file at launch, and fixes from the first call.

**Design critique and quick fixes (2026-12-09):**
- **The critique.** At the user's request: an impeccable critique of the site, with the Emil Kowalski animation skills and the taste skill. The landing scored 26/36 on Nielsen's heuristics (72 %, "Good"), with findings F1–F16.
- **Quick fixes applied.** The user approved the fixes that keep the look: the demo jump (F2), the misleading icons (F3, F4), contrast, 44 px tap targets on phones, and the motion fixes. See "Quick design fixes from the critique" below.
- **The rest of the critique is applied (2026-12-22).** The user asked for all remaining findings except those that do no good, with efficiency, accessibility, UI/UX standards and fewer template looks as the goals. The landing is rebuilt around the product, and the demo workspace opens with its example. See "Landing rebuild after the critique" below.

**Where we stopped (2026-12-07):**
- **Main is current on the user's computer.** PR [aionogi/aisistent#9](https://github.com/aionogi/aisistent/pull/9) (voice test call) is merged. The user pulled `main` and ran `npm run migrate:supabase`, which applied migrations 0012 and 0013 on Supabase.
- **Voice waits for budget.** The voice accounts (LiveKit Cloud, Soniox, Azure Speech) are not created yet; the user plans to create them in the coming days. Until then the test call stays off, and no real call has been made.
- **Launch-readiness review (2026-12-07).** At the user's request: [launch-readiness.md](launch-readiness.md) lists each item for real customers and for a public launch, with its status, evidence and owner. It also covers the four security questions:
  - session tokens in browser storage: none;
  - admin checks only in the browser: no, the server enforces them;
  - sign-in without a rate limit: the app limits it, and Auth0's protection is to be confirmed;
  - password strength: Auth0's policy, to be confirmed.
- **Gaps found:**
  - blocking: no privacy policy, terms or data processing agreement (new risk R26, lawyer);
  - for public launch: no social preview image, sitemap or robots file (the site is `noindex` on purpose), and no analytics;
  - performance: the content jumps when the workspace and onboarding load (CLS about 0.2).
- **Design changes (2026-12-07).** After hearing the proposals, the user chose 1–5 and 7, and they are applied (see "Design changes chosen by the user" below). Proposal 6 waits for the legal texts.
- **Legal drafts (2026-12-07).** At the user's choice, there are Serbian drafts for the lawyer. Since 2026-12-22 the user keeps them outside the repository, which is public:
  - a data inventory from the code;
  - a privacy policy;
  - terms of use;
  - a data processing agreement;
  - 18 questions.

  The site shows and links to none of them until the lawyer approves.
- **User's next steps:**
  - send the legal drafts (files kept outside the repository) to the lawyer;
  - check the Auth0 settings (runbook "Auth0 sign-in protection");
  - create the voice accounts when the budget allows;
  - find a lawyer for R23, R25 and R26.

**Checkpoint — M4 telephony step 1, voice test call from the browser (2026-12-01):** the user approved the telephony plan and chose to start with a test call from the browser, which needs no company and no number (the clients will be firms in Serbia; there is no company yet). Built locally and tested; **off until the user creates the accounts**, applies migration 0013 and starts the worker.
- **What it does:** "Asistent" → "Probni poziv" (`/org/<id>/assistant/call/`, owners and admins with MFA). The owner talks; the assistant greets with an AI disclosure and answers in Serbian from the firm's settings and knowledge, in short spoken sentences (`buildInstructions(…, "test-call")`, `SPOKEN_STYLE`). The call appears under "Razgovori" as "Probni poziv"; a name and phone number make a request for the team. No audio is recorded.
- **App code:** migration `0013_voice_test_call.sql` (channel `test_call`, `app.voice_sessions`, `start_voice_session`, `open_voice_session`, `finish_voice_session`, `record_voice_usage`, `voice_session_transcript`, `record_voice_request`); `lib/db/voice.ts`; `lib/voice/` (configuration, LiveKit token with agent dispatch, greeting and report checks, worker secret, cost estimate); the page and `startTestCallAction`; worker endpoints `app/api/voice/session/` and `app/api/voice/finish/`; `AssistantCallView` with `livekit-client`; CSP `connect-src` for the LiveKit project and `Permissions-Policy: microphone=(self)`.
- **Voice worker:** a separate Node.js program in `voice/` (LiveKit Agents 1.10.0): Soniox or Deepgram speech-to-text with Serbian only, the Anthropic plugin with the site's model, Azure text-to-speech written here (`lib/azure-tts.ts`, REST, `sr-Latn-RS-SophieNeural`), turn ends from the speech-to-text endpointing, `record: false`, a goodbye 10 seconds before the 5-minute limit, a report to the site at the end and room deletion so the browser hangs up too. `npm run check` verifies the settings without printing values. Dependencies are pinned and were at least two weeks old (`npm install --before=2026-11-16`).
- **Browser behavior:** the call ends when the assistant leaves; if no assistant joins within 20 seconds, or it never spoke, the page says "Asistent se nije javio…".
- **User's next steps** (runbook "Voice test call (LiveKit)"): create LiveKit Cloud (free Build plan), Soniox (pay as you go) and Azure Speech (EU region) accounts; after the merge, `npm run migrate:supabase` for 0013 (and 0012 if not yet applied); set the five Vercel variables and redeploy; fill `voice/.env.local`, then `npm.cmd ci`, `npm.cmd run check`, `npm.cmd start` in `voice/`; make a test call and report speed and understanding.
- **Not verified:** a real call through LiveKit Cloud, Soniox, Azure and Claude (no accounts here). Risk R25 records where voice data goes.
- **Next steps after a good test:** step 2, a real +381 number through SIP (needs a company and a number provider); hosting the worker on a server instead of the user's computer.

**Live (2026-11-30):** PR [aionogi/aisistent#8](https://github.com/aionogi/aisistent/pull/8) (requests for the team) is merged; CI passed 296 unit/database, 35 HTTP and 11 recovery tests. The user must apply migration 0012 with `npm run migrate:supabase`.

**Research — telephony for Serbia (2026-11-30):** [docs/research/telephony-serbia.md](research/telephony-serbia.md) covers:
- how firms forward unanswered calls (`**61*`);
- where to get a +381 number (Twilio has no Serbian voice numbers; Telnyx, Zadarma and domestic operators do);
- Serbian speech-to-text (Soniox, Deepgram, Azure) and text-to-speech (Azure sr-RS; ElevenLabs lists only Croatian);
- self-run LiveKit Agents with the Anthropic plugin versus hosted platforms, rough cost per minute, and legal points.

The proposal is a LiveKit Agents prototype in Node.js with Soniox or Deepgram, Azure sr-RS voices, Claude Haiku and a SIP trunk. It waits on the user's decisions: company registration, self-run or hosted, and the accounts to create. Nothing was built or bought.

**Decision (2026-11-30):** for now the product serves Serbia only; EU data processing is not pursued. R23 is now framed under Serbia's Law on Personal Data Protection: the transfer to Anthropic's API in the US needs a lawyer's confirmation before real customers. The Kanali notice now says that messages are processed by an AI service in the US.

**Checkpoint — requests for the team (2026-11-30):** at the user's choice of next M4 step. Built locally and tested; **needs migration 0012 after the merge**.
- **What it does:** a customer leaves a name and phone in the website chat or the test chat, and the conversation gets a request for the team. Razgovori shows "Otvoren zahtev" in the list and a "Zahtev za tim" card with name, phone (`tel:` link), what they want and the preferred time. Any member marks it "Označi kao rešeno" or "Vrati u otvorene". The overview of a set-up firm shows "N otvorenih zahteva" with a link to the filter.
- **Code:**
  - extraction rules and schema in `lib/assistant/requests.ts`;
  - capture after the reply in `lib/assistant/capture.ts`, run with `after()` from the chat endpoint and the test chat action;
  - a generic structured-output call `askForJson` in `lib/assistant/anthropic.ts`;
  - database access in `lib/db/requests.ts`;
  - migration `0012_customer_requests.sql` (table, `upsert_customer_request` not granted, `site_chat_record_request`, `record_test_request`, `set_request_status`, the export with requests).
  - The replies themselves are unchanged.
- **Local development:** the mock provider answers the extraction with a "Probni klijent" request when a customer line holds a phone number.
- **Not yet:** email or push notifications to the team (no sending domain). Requests from phone calls come with telephony.

**Live (2026-11-30):** PR [aionogi/aisistent#7](https://github.com/aionogi/aisistent/pull/7) with the preview page is merged; the user reports that everything works on the live site. The user's older computer (`C:\Users\Djordje\Desktop\aisistent\aisistent`) needed `npm.cmd` or `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, because PowerShell blocked `npm.ps1`.

**Checkpoint — preview page for the website chat (2026-11-29):** at the user's request, "Kanali" links to "Pogledaj na probnoj stranici" (`/org/<id>/site-preview/`), because the user has no own domain yet.
- The page is an invented website built from the firm's own name, description, address, services and working hours. Empty fields show neutral placeholders, never invented details. A dark bar on top says it is a preview, not public, and that its messages are real conversations.
- The page loads the real `widget.js`; the chat is framed by this site itself.
- Migration `0011_site_chat_preview.sql` lets the chat be on with no website listed; it then works only on the preview page. The frame policy of a known chat always includes `'self'`.
- The preview removes the chat button when it closes (`data-aisistent-widget`), and links back with a full page load, so the button never stays on workspace pages.
- **User's next step after the merge:** `npm run migrate:supabase` for 0011, then open the preview from "Kanali".

**Live (2026-11-29):** PR [aionogi/aisistent#6](https://github.com/aionogi/aisistent/pull/6) is merged; its CI passed 282 unit/database, 33 HTTP and 11 recovery tests. The user applied migration 0010 with `npm run migrate:supabase` and confirmed `RATE_LIMIT_IP_HEADER` is set in Vercel. Not yet tried: the chat on a real test website. The user has no own domain yet.

**Checkpoint — replies match the chosen tone (2026-11-27):** at the user's request the assistant no longer explains how it reached an answer, and it sounds like the tone the owner chose. "Profesionalan" means polite, formal (Vi), one or two sentences, about 30 words and no emoji. "Srdačan" is relaxed ("Hej!", "Super!", "Vidimo se!"), up to three sentences and about 45 words, with at most one fitting emoji and never with complaints, problems or refusals; it answers informally only when the customer writes informally. "Kratak i jasan" is one sentence, two with contact details, about 20 words and no emoji. Each tone has a sample line in the instructions, and a "never write" example shows the explained booking reply from the first real run (`lib/assistant/instructions.ts`, `TONE_STYLE`). The tone cards now say this plainly, and the "Srdačan" greeting suggestion starts with "Hej" (no emoji, because the greeting will also open calls). The evaluation runs 27 cases in all three tones. A new common check flags explained conclusions; tone checks cover length and emoji. Not yet run against the real model; the user runs it. The site chat changes (M4 step 2) and these went into one pull request on 2026-11-29, after six real evaluation runs (see the verification record).

**Checkpoint — M4 step 2, chat on firms' websites (2026-11-26):** built locally and tested; **off until a firm turns it on, and only for test websites until R23 is resolved**.
- **What it does:** owners and admins with MFA open "Kanali" (`/org/<id>/channels/`), turn on "Chat na sajtu", list up to five https websites and a daily message limit (default 300), and copy the embed code `<script src="…/widget.js" data-aisistent="<widget id>" async></script>`. The firm's website shows a round button; the chat page `/chat/<widget id>/` opens in a frame, says that an AI answers and asks visitors not to type passwords or card details. Conversations appear under "Razgovori" as "Chat sa sajta" ("Posetilac sajta").
- **Code:** migration `0010_site_chat.sql` (channel `web`, `site_chat_settings`, `site_chat_threads`, functions `set_site_chat`, `site_chat_frame`, `site_chat_open`, `site_chat_thread`, `site_chat_append`, `record_site_chat_usage`; the export now includes the settings). Server logic in `lib/site-chat/` (`policy.ts` rules and origins, `token.ts` visitor tokens, `conversation.ts` answering), database access in `lib/db/site-chat.ts`, endpoint `app/api/chat/[publicId]/route.ts`, chat page `app/chat/[publicId]/page.tsx` with `components/site-chat/`, embed script `public/widget.js`, settings page `channels/` with `ChannelsView`. `buildInstructions(draft, now, "site")` keeps the assistant on the business and marks unrelated replies with `[OFF_TOPIC]`, which is removed before storing.
- **Abuse protection** (the user's question, 2026-11-26): only the listed websites may frame the chat (`frame-ancestors` per firm in `proxy.ts`; `X-Frame-Options: DENY` stays on every other page). The endpoint accepts JSON only from the chat page's own origin. Limits: 8 messages a minute and 40 an hour per address, the firm's daily limit, 40 messages per conversation and 500 characters per message. Repeats are refused, and three unrelated messages in a row end the conversation. The shared daily budget, the "Kanali" switch and `ASSISTANT_ENABLED` stop it. Risk R24 records the rest (Cloudflare with Turnstile if abuse appears).
- **User's next steps** (runbook "Website chat"): `npm run migrate:supabase` for 0010; check `RATE_LIMIT_IP_HEADER=x-forwarded-for` in Vercel; try it on a test website only.
- Also changed: the workspace footer no longer calls a firm's conversations examples; "Kanali" is in the navigation of real firms.

**Checkpoint — AI disclosure, reply style and evaluation set (2026-11-26):**
- **AI disclosure:** the assistant settings warn when a greeting does not say the assistant is an AI (Latin or Cyrillic; EU AI Act Article 50, market risk R20), with a "Dodaj u pozdrav" button. The instructions then make the first reply disclose it. Code: `lib/workspace/disclosure.ts`.
- **Reply style:** one to three short sentences, about 40 words, no explaining the reasoning, one question at a time.
- **Evaluation set:** `npm run eval:assistant` (`lib/assistant/evaluation.ts`, `scripts/assistant/evaluate.ts`) runs Serbian conversations (now 27, in all three tones) against the real model with the key from `demo/.env.assistant.local`. First real run 2026-11-27, see the verification record.
- **User decision for M4 step 2:** the site chat widget for firms' own websites, with conversations in the firm's workspace ("Razgovori"). Firms keep only the widget on their site. Abuse protection from day one:
  - allowed domains per firm;
  - per-visitor, per-IP and per-firm limits, the server budget and per-firm and global stops;
  - message length limits and repeat rejection;
  - network DDoS protection (Vercel, later Cloudflare with Turnstile when traffic looks suspicious);
  - short replies, and an off-topic counter that ends a conversation after repeated unrelated messages without further AI requests.

**Live AI test chat works (2026-11-26):** the user ran `npm run migrate:supabase` and added `ANTHROPIC_API_KEY` (personal test account) and `ASSISTANT_ENABLED=true` to Vercel Production, then redeployed. In the live test chat the assistant (`claude-haiku-5-5`) behaved correctly on a garage firm's data:
- it read the opening hours (08:00–17:00) and took "u 2" as 14:00;
- it said it cannot see the calendar, so it did not confirm the slot;
- it offered to note the request for the team, listed the firm's own services, and asked for a name and phone number.

Observations: the firm's own greeting did not mention that the assistant is an AI, and the reply ran four sentences against the one-to-three in the instructions. The test chat requires an MFA session, so the Auth0 step-up apparently still works after the trial (user to confirm). Next proposals:
- a warning in the assistant settings when the greeting does not disclose AI;
- tighter reply length;
- a Serbian evaluation set against the real model;
- then the next M4 channel.

**Decisions (2026-11-24):**
- The user works from a fresh clone at `C:\Users\Djordje\Desktop\aisistent` on their current computer. Local settings files were copied there; the Supabase CA certificate is kept outside the repository.
- For testing the AI test chat, the user may use a personal Anthropic account. Before real customer data the key moves to a company account; the runbook "AI assistant (Anthropic)" has the switch.
- Still pending:
  - the user's `npm run migrate:supabase` for 0009, which needs the line-ending fix in `main`;
  - the Anthropic key in Vercel;
  - the overdue Auth0 MFA continuity check (trial ended about 2026-11-19).

**Fix — migrations across Windows and Linux checkouts (2026-11-14):** the user's `npm run migrate:supabase` for 0009 stopped with "Migration 0004_operational_safeguards was changed after it was applied". The live `public.schema_migrations` holds CRLF-file checksums for 0001–0003 and 0006–0008, but LF-file checksums for 0004 and 0005. The user's new checkout (`C:\Users\Djordje\Desktop\aisistent\aisistent`, `core.autocrlf=true`) has CRLF files. The migrator now hashes migration text with LF line endings and also accepts the CRLF checksum of the same text (`migrationChecksums` in `lib/db/migrator.ts`); new rows store the LF checksum. The restore drill and the synthetic restore test use the same rule. `.gitattributes` keeps `*.sql` LF. The failed run applied nothing.

**Latest checkpoint — M4 step 1, AI test chat (2026-11-14):** the user approved starting M4 and chose Anthropic, with `claude-haiku-5-5` during development (Opus later via `ASSISTANT_MODEL`). Built locally and tested; **off on the live site until the user creates the Anthropic account and key**.
- **What it does:** owners and admins with MFA open "Asistent" → "Isprobaj asistenta" (`/org/<id>/assistant/test/`) and write as a customer. The assistant answers only from the firm's settings and knowledge base, follows its unknown-answer, handoff and booking rules, never invents prices or availability, and says it is an AI.
- **Code:** provider code only in `demo/lib/assistant/anthropic.ts` (SDK `@anthropic-ai/sdk` pinned at 1.6.0, low effort, default thinking, no sampling parameters). Instructions in `instructions.ts`, with firm text fenced as data. Configuration in `config.ts`; cost estimate in `pricing.ts`.
- **Database:** migration `0009_assistant_test_chat.sql` adds channel `test` and editor-only functions `append_test_messages`, `assistant_budget_available` and `record_assistant_usage`, plus the totals-only table `assistant_daily_spend`. `record_conversation` stays ungranted.
- **Limits:** 12 messages per minute per person, 200 per firm per day, a daily USD budget, 500 characters per message and 60 messages per conversation. The emergency stop is `ASSISTANT_ENABLED`. The history comes from the database.
- **Where it shows up:** test conversations appear in Razgovori as "Probni razgovor". `npm run dev:local-auth` uses a mock provider whose replies say no AI wrote them.
- **User's next steps** (runbook "AI assistant (Anthropic)"): `npm run migrate:supabase`, an Anthropic account with a monthly spend limit, then the key and `ASSISTANT_ENABLED=true` in Vercel, a redeploy, and the live check.
- **Agent's next steps after that:** real-model checks in Serbian and prompt-injection evaluations; R23 (data outside the EU) before real customer data.
- **Not run here:** `npm run test:recovery`. The new migration needs PostgreSQL 17 clients, which this container lacks; GitHub CI runs the recovery suite on the pull request.

**Latest checkpoint — suggestions stay suggestions (2026-11-14, after PR #1 merged):** at the user's request the UX rule is now: nothing is entered on the person's behalf. Empty fields show only a placeholder, and industry recommendations are applied with a click. A firm that has not saved yet starts from `createEmptyOrganizationDraft` (no working days, empty times, no greeting; tone, topics and the unknown-answer rule keep neutral defaults because a choice always holds a value). `chooseIndustry` now fills in only the business name, from the firm's own name. The industry's typical hours appear as a suggestion with "Primeni ovo radno vreme". Its usual tone and topics for the team are marked "Preporučeno" without being selected. The greeting field's placeholder shows an example with the firm's name, and "Predloži pozdrav prema tonu" fills it. The hours and behavior steps are therefore unfinished until the person acts. The demo is unchanged. Next: the user wants to keep developing the workspace; ask which area comes next (options in the final message of this session).

**Latest checkpoint — new firms start empty (2026-11-14):** in a real organization, choosing an industry (onboarding and the Asistent page) no longer writes the demo's invented business, services, address, website and answers into the firm. `chooseIndustry` (`lib/workspace/templates.ts`) sets the industry, starts the business name from the firm's name when it is empty, and moves only settings still at their previous suggestion (hours, tone, topics for the team, an unchanged suggested greeting) to the new industry's suggestion; nothing the person entered is replaced, so no confirmation is needed. Typical services (names only, the person adds the duration) and typical customer questions (the person writes each answer) are offered as pale azure suggestion pills in the business form and on the knowledge page (`lib/workspace/suggestions.ts`); the knowledge page's "Vrati primere za delatnost" stays in the demo only. The demo still fills its full example. The onboarding header of a real firm now says "Podaci firme" instead of "Demo · primer podataka" (a pre-existing mislabel found in the browser check). Firms created earlier may still hold the example; their overview keeps flagging it ("Još stoji primer"), and nothing changes their stored data automatically. Pushed to PR [aionogi/aisistent#1](https://github.com/aionogi/aisistent/pull/1) together with the sign-in entry.

**Latest checkpoint — sign-in opens the real workspace (2026-11-14):** the user handed backup activation to another person and asked to develop the workspace, starting with sign-in landing in the person's own firm instead of the demo. Sign-in now returns to a new entry page, `/app/` (`app/(platform)/app/page.tsx`, rules in `lib/workspace/entry.ts`): no firm → a welcome page with the create form (then onboarding, as before); one firm → `/org/<id>/`; several → the firm last opened on this device, otherwise a choice page. The last firm is remembered in the `aisistent_last_org` cookie (only the id, 90 days, `SameSite=Lax`, `Secure` on HTTPS), written in the browser by `RememberOrganization` when a firm's page is shown (the proxy cannot tell prefetches from visits), used only when it matches a current membership read from the database, and cleared by the proxy on `/auth/logout`. The home page's "Prijava" links go to `/app/`; the footer's demo link now reads "Demo radni prostor". In a firm, the sidebar card opens a menu with the person's firms, "Nova firma", "Nalog" and "Odjava" (also on phones, where the account had been unreachable from the workspace). No migration, Auth0, Vercel or Supabase change is needed; the Auth0 callback URL is unchanged. Next workspace step to propose: new firms start empty instead of with industry examples. See the verification record.

**Latest checkpoint — encrypted backup tooling and watchdog (2026-11-03):** the user authorized the sequence backups → monitoring → MFA continuity → onboarding. `ops:backup`, `ops:backup:keys`, `ops:backup:check` and `ops:backup:verify` are implemented for a trusted worker. Standard age encryption uses a public recipient on the worker and an offline recovery identity; a single PostgreSQL snapshot streams straight to ciphertext, publishes atomically, and prunes only validated expired copies while preserving a per-source minimum. The independent watchdog detects missing/stale/hash-invalid copies. See [BACKUPS.md](operations/BACKUPS.md) for commands, policy variables and activation gates. No real backup destination, scheduler, upload adapter or alert delivery is configured: a storage/plan choice and operator-owned credentials are still required before activation. Do not claim that production is now backed up.

The user confirmed the live MFA sign-in works after `f0c8595`; GitHub checks and the Vercel deployment for that commit passed and public pages returned HTTP 200. This confirmation does not replace the Auth0 trial/plan continuity check.

**Latest checkpoint — review fixes after `bb96fa5` (2026-11-03):** all six reported review findings are addressed: production setup requires MFA, discarded HTTP responses close immediately, CSV delimiter detection follows quoted logical records, temporary database administrator credentials are random per cluster, and recovery detects audit events absent from the actual snapshot and warns about conversation deletions. No migrations or provider configuration changes are required. Earlier checkpoint descriptions below are historical; use this section and the newest verification record for current work.

**Platform decided (2026-10-28):** Vercel (Hobby while the site is built, a paid plan before commercial use), Supabase PostgreSQL in Frankfurt used only as a database, Auth0 EU; Lettermint (replaced Resend on 2026-11-01), Cloudflare DNS and Sentry; PostHog later; no Upstash or Pinecone; private storage when uploads start. Details, constraints and sources: [m3-platform-options.md](architecture/m3-platform-options.md#decision-2026-10-28). The accounts exist. The Vercel project (`https://aisistent-jsxx.vercel.app`) runs in `fra1`, and the Supabase database has all migrations (2026-10-31). The deployed app's variables are set, and sign-in, saved data and the cleanup route work on the deployed site (2026-10-31).

M1 and M2 are implemented. The user wants milestone-based progress in [aionogi/aisistent](https://github.com/aionogi/aisistent) so Claude or another AI agent can continue from GitHub. M3 (persistent platform and production security) is in progress. On 2026-10-21 the user chose combination A from [m3-platform-options.md](architecture/m3-platform-options.md): Render in Frankfurt for hosting and Postgres, Auth0 with an EU tenant for identity, and Cloudflare R2 with EU jurisdiction for private files.

M3 checkpoint 1 adds the Node.js deployment configuration and the database tenancy foundation with tested row-level security. Nothing is deployed yet: the user must first open the provider accounts (see "Provider setup" below). M3 checkpoint 2 adds Auth0 sign-in with server-side sessions stored encrypted in PostgreSQL, user provisioning at sign-in, and an account page where a verified user creates an organization. It is tested end to end against a local mock identity provider.

M3 checkpoint 3 connects the M2 workspace screens to organization data: `/org/<id>/` reuses the same onboarding and workspace components, loads the configuration and knowledge from PostgreSQL for verified members, and saves edits automatically through a Server Action with optimistic revisions. The demo at `/workspace/` is unchanged.

M3 checkpoint 4 adds team management: owners invite people by link, change roles, and remove members; owners and admins read the organization's activity log.

M3 checkpoint 5 reviews Claude's `ec549e3`, fixes confirmed authorization/concurrency defects, and adds provider-neutral operational safeguards. M3 remains incomplete; there is no deployed production environment, active cleanup schedule, configured alert sink, managed restore-drill evidence, or approved hosting choice. See [operations/RUNBOOK.md](operations/RUNBOOK.md).

**Current checkpoint 6 (2026-10-22):** `npm run test:recovery` now performs a real logical backup/restore using synthetic data in two disposable local PostgreSQL clusters. It checks data/migration digests, security definitions, fresh database credentials, RLS and restored-session/invitation invalidation, followed by new session storage and saves. This completes the previously listed provider-independent recovery task. It does not prove managed backups, deployed recovery, full restored-target OIDC sign-in or production recovery objectives. The next steps are the outstanding notice browser check and the provider/deployment gates below.

**Current checkpoint 16 (2026-10-29):** the Vercel and Supabase configuration. The user's Vercel project runs the demo without a database. The repository now has `demo/vercel.json` (functions in `fra1`, a daily cleanup cron), a cleanup route behind `CRON_SECRET`, TLS verification against the database provider's CA (`DATABASE_CA_CERT`), statement and idle-transaction timeouts as role settings so they survive Supabase's transaction pooler, a configurable pool size, and migrations run from a trusted computer instead of the build; `render.yaml` is removed. The user's next steps are in the runbook section ["Vercel and Supabase setup"](operations/RUNBOOK.md#vercel-and-supabase-setup). Nothing is connected to Supabase yet.

**Checkpoint 15 (2026-10-28):** knowledge import from a public web page. In an organization, "Uvezi odgovore" now offers "Sa stranice sajta": the server fetches the one page at the address given and suggests question/answer pairs from FAQ data, `<details>`, definition lists, tables and headings; the person ticks what to add, and the normal validated save stores it. The fetch follows the OWASP SSRF guidance (see the verification record). The preview now has checkboxes for file imports too. This closes the "URL import" gap in the security evidence; uploads and private storage remain.

**Checkpoint 14 (2026-10-28):** two provider-independent M3 closings. The migrator now sets the application login's password as a SCRAM-SHA-256 verifier, so the plain password never reaches SQL text or statement logs (this resolves the logged `ALTER ROLE ... PASSWORD` risk). [docs/security/m3-evidence.md](security/m3-evidence.md) maps each security requirement to local evidence and gaps and keeps a risk register (R1-R15) with owners. See the verification record below.

**Checkpoint 13 (2026-10-28):** durable conversation records. Migration `0008_conversations.sql` stores conversations and transcripts per organization with RLS, a retention period that owners set on the Firma page (default 90 days), cleanup of expired conversations, and inclusion in export and organization deletion. The Razgovori page shows stored conversations when there are any and the examples otherwise. Nothing creates records yet: `app.record_conversation()` is granted to no role until M4's ingestion path exists. See the verification record below.

**Checkpoint 12 (2026-10-28):** an accessibility pass over every page, public and signed-in, at 1280 and 390 px, with an in-page audit script (duplicate ids, broken ARIA references, unnamed controls and fields, exposed icons, heading order, `main`/`lang`, positive `tabindex`, text contrast, and WCAG 2.5.8 target size with its spacing exception). Fixed: 35 decorative icons exposed to screen readers, `aria-controls` pointing at elements that were not rendered, four small texts below 4.5:1 plus a logo mark, and a skipped heading level in the configuration summary. The platform decision is on hold until the user has talked to their team. See the verification record below.

**Checkpoint 11 (2026-10-28):** the production Content-Security-Policy no longer allows inline styles. Fixed bar heights moved into CSS, the two dynamic progress bars set their width through the CSSOM, and Serbian 404 and error pages replace Next.js's defaults, which relied on inline styles. Development keeps `'unsafe-inline'` for styles and `'unsafe-eval'` for scripts, which the Next.js dev overlay and hot reloading need. See the verification record below.

**Checkpoint 10 (2026-10-28):** the account page lists the signed-in user's active sign-ins (times only) and offers "Odjavi me sa svih uređaja", which ends every application session of that user immediately and then signs this browser out at the identity provider. Sessions at the provider on other devices are not ended; that needs the provider's management API after the identity decision. See the verification record below.

**Checkpoint 9 (2026-10-27):** owners and admins import knowledge from a CSV or text file. The file is read in the browser only; a preview lists what will be added and which rows are skipped and why, and accepted entries join the draft and are saved through the existing, server-validated workspace save. Works in the demo workspace too. See the verification record below.

**Checkpoint 8 (2026-10-27):** organization data rights, built and tested locally without provider accounts. A new **Firma** page lets owners download everything the organization holds as JSON and permanently delete the organization by repeating its name; every member can leave, except the last owner. Migration `0006_organization_data.sql` adds the database functions under the existing lock order. See the verification record below.

**Checkpoint 7 (2026-10-27):** the outstanding browser check of the non-MFA owner notice is done, and it found three real defects, now fixed: read-only sessions (members, and owners/admins without MFA) saw assistant forms that silently ignored typing; owners without MFA saw team controls whose every action failed; and the MFA step-up link had never completed a sign-in locally because the mock provider omitted `auth_time`, which `max_age=0` requires. Step-up now returns to the organization and is covered end to end. See the verification record below. Next work needs the provider decision (see "Next agent's first steps").

Small follow-up: the inactive CI template now includes PostgreSQL 17 client installation and a required recovery-test step on `ubuntu-24.04`. See [CI setup](ci/README.md). Activating the workflow and obtaining a passing GitHub run are still pending.

Earlier checkpoint 5: [`9e813b3`](https://github.com/aionogi/aisistent/commit/9e813b3685413b4ce72558ab442c1876693b535c), pushed to `main`. Subsequent startup-documentation cleanup and invitation HTTP authorization coverage are recorded below. Checkpoint 6 supersedes the earlier next-task recommendation; use the current next-agent steps.

The earlier uncommitted local M2 draft was preserved in a local Git stash named `preserve pre-Claude local M2 draft before ec549e3 sync` before fast-forwarding to Claude's work. It is obsolete relative to the shipped M2 implementation; do not apply it to current `main`. It is not part of the GitHub handoff.

- M1 tag: [`milestone-1-interactive-demo`](https://github.com/aionogi/aisistent/tree/milestone-1-interactive-demo) at `0517b631fc31d7b579cc089a40eb9d404f70e72f`.
- M2 tag: [`milestone-2-app-shell`](https://github.com/aionogi/aisistent/tree/milestone-2-app-shell) at `479188b983699114e0393875592292f109273dbe`, pushed on 2026-10-21 together with `main`. The implementation commit is `fbd4ae8`.
- Private demo: [aisistent](https://aisistent-demo.cheery-pin-9983.chatgpt.site), owner-only access. It was published from M1 and has **not** been republished with M2; the M2 screens are available by running the source locally.
- Continue from current `main`.

The user explicitly deferred production security implementation, pricing, and monthly recurring billing until after the demo. Strong security remains a requirement before real customer data and paid use. The merchant company is based in Serbia.

## What exists

- A Next.js 16 App Router application in `demo/`, with React 19, TypeScript, Lucide icons, and self-hosted Manrope.
- **Landing page (M1)** at `/`: Serbian marketing page, four scripted industry conversations with playback controls, example dashboard preview, FAQ, mobile navigation. M2 added links to the workspace and onboarding. A channels strip between the workflow steps and the conversation demo (`components/AssistantChannels.tsx`) offers "Započnite podešavanje" and "Pogledajte demo"; the phone assistant card links to the simulation, while WhatsApp, e-mail, and website chatbot are marked "Uskoro" because they are not built.
- **Guided onboarding (M2)** at `/onboarding/`: five steps (`industry`, `business`, `hours`, `assistant`, `review`), each a static route generated from `[step]`. `/onboarding/` resumes at the first incomplete step.
  - Industry choice fills an example template (salon, clinic, auto service, restaurant, or an empty "other"). While the draft is still an unedited template, switching industry replaces it silently; after edits, an inline confirmation asks whether to replace or keep the user's details.
  - Business details with up to eight services, working hours per day with "copy Monday to weekdays", and assistant behavior (name, tone, greeting with a tone-based suggestion, booking on/off, handoff topics, unknown-answer rule).
  - Review shows the full configuration with per-section status and edit links, next to a rule-based reply preview.
  - Steps unlock in order. Blocked "next" reveals inline errors and an error summary whose links focus the affected field.
- **Workspace shell (M2)** at `/workspace/` with sidebar navigation (horizontal tab row below 860 px):
  - Overview: setup checklist and "load complete example" before onboarding is finished; afterwards status cards, recent example conversations, and the greeting.
  - Conversations: five example conversations assembled from the draft (services, hours, knowledge, handoff and unknown-answer rules), with search, status filters, detail and transcript.
  - Assistant: tabbed editor (business, hours, behavior, review) reusing the onboarding forms, with live validation, problem counts per tab, and the reply preview.
  - Knowledge: add, edit, delete (with confirmation), search, and restore industry examples.
  - Reset: "Obriši nacrt" clears the draft after a native modal confirmation.
- **M3 foundation:**
  - Node.js server deployment instead of static export. Since checkpoint 16 `demo/vercel.json` runs the functions in `fra1` with a daily cleanup cron; the Render Blueprint (`render.yaml`) was removed.
  - `proxy.ts` sets a per-request nonce Content-Security-Policy built by `lib/security/content-security-policy.ts` (production: `style-src 'self' 'nonce-…'`, no inline style attributes, no `'unsafe-eval'`; checkpoint 11); `next.config.ts` adds static security headers (HSTS in production, nosniff, frame denial, referrer and permissions policies). Pages render dynamically so scripts carry the nonce.
  - `/api/health/` liveness endpoint; `/api/cron/cleanup/` runs the bounded cleanup for Vercel Cron behind `CRON_SECRET` (checkpoint 16).
  - Database schema `app` (users, organizations, memberships, assistant configs, knowledge entries, audit events) with RLS, a NOLOGIN `aisistent_runtime` role, and a restricted `aisistent_app` login that is not a member of the owner role.
  - Tenant-scoped data access (`withUser`, `withOrganization`) with transaction-local context and live membership checks; repositories for configuration (optimistic revisions), knowledge, memberships, and audit events.
  - Migration runner with checksums and an advisory lock; `npm run db:migrate` runs from a trusted computer before a deploy, never in the Vercel build (runbook "Vercel and Supabase setup").
  - Real PostgreSQL 17 integration tests run through `npm test`; see the latest verification record for the current suite count and coverage.
- **M3 sign-in (checkpoint 2):**
  - `@auth0/nextjs-auth0` v4 mounted from `proxy.ts` (login, callback, logout, back-channel logout); the client-side access-token endpoint is disabled and no refresh tokens are requested.
  - Stateful sessions: the cookie holds only the SDK's encrypted session id; `app.auth_sessions` stores its SHA-256 hash and an AES-256-GCM payload (key derived from `AUTH0_SECRET`, bound to the id hash). 12 h inactivity, 3 days absolute. The runtime role reaches the table only through SECURITY DEFINER functions.
  - Only `sub`, `name`, `email`, `email_verified`, and `amr` are kept in the session. A verified sign-in calls `provisionUser`; `getCurrentAccount()` resolves the user from the session and database on every request.
  - `/account/`: signed-out, not-configured, and signed-in states; membership list; organization creation through a Server Action that rechecks identity, email verification, MFA (when `AUTH_REQUIRE_MFA=true`), and the name on the server. MFA step-up uses Auth0's `acr_values` redirect.
  - `returnTo` is limited to same-origin paths; provider error text is never shown.
  - `npm run dev:local-auth` runs the signed-in app locally with a temporary database and a mock OpenID Connect provider (`oauth2-mock-server`); `npm run test:e2e` drives the full sign-in round trip.
- **Organization workspace (checkpoint 3):**
  - Routes under `app/(platform)/org/[organizationId]/`: overview, conversations, assistant, knowledge, and onboarding with the same components as the demo. The layout verifies the session and membership on the server; unknown ids and non-members get the same 404.
  - `WorkspaceEnvironment` tells shared components whether they run in the demo (`/workspace`, browser-tab draft) or for an organization (`/org/<id>`, server data), and supplies paths, organization name, and role.
  - `OrganizationDraftProvider` implements the same draft context as the demo provider: edits apply immediately and are saved 0.7 s later, one request at a time; new knowledge entries receive server ids from the response; a revision conflict, lost session, or lost permission stops saving and shows a notice; leaving with unsaved changes triggers the browser warning.
  - `saveWorkspaceAction` re-reads the signed-in user, re-parses the draft (`parseDraft`), checks size limits (`checkDraftLimits`), requires owner or admin, and calls `saveWorkspace`, which stores the configuration with a revision check, reconciles knowledge rows by id (foreign ids become new rows), and writes a `workspace.save` audit event.
  - Members (role `member`) see a read-only workspace; onboarding redirects them to the overview.
  - Creating an organization on `/account/` now opens its onboarding; the account page links to each organization.
- Conversations and statistics in the organization workspace are still examples built from the configuration; no calls or messages exist.
- **Team management (checkpoint 4):**
  - Migration `0003_team_management.sql`: `app.invitations` (token stored only as SHA-256; the application cannot read hashes) and SECURITY DEFINER functions that re-check the caller's role: `create_invitation`, `revoke_invitation`, `invitation_preview`, `accept_invitation`, `change_member_role`, `remove_member`, `list_members`, `audit_log`.
  - Invitations: owner only; 7-day links; a new invitation for the same address replaces the open one; existing members cannot be re-invited. Accepting requires the signed-in user's **verified** email to equal the invited address, so a forwarded link is useless to anyone else. Email sending is not connected: the owner copies the link (shown once).
  - Roles: owner (team and everything), admin (configuration and knowledge), member (read only). The last owner cannot be demoted or removed. Checkpoint 5 serializes team mutations on the organization row and rechecks ownership after lock waits, in addition to protecting the last owner.
  - Removal takes effect on the member's next request because every organization request re-checks membership; their sign-in session is not ended, since it may serve other organizations.
  - Pages: `/org/<id>/team/` (members; owners also invite, change roles, remove, and revoke), `/org/<id>/activity/` (owners and admins; last 100 events with actor names), `/invite/<token>/` (sign in, preview, accept). Team changes require MFA when `AUTH_REQUIRE_MFA=true`.
  - Autosave writes at most one `workspace.save` audit entry per person per 15 minutes.
  - `npm run dev:local-auth` accepts `/auth/login?login_hint=<name>@example.test` to sign in as another mock user.
- Production architecture and security requirements in the documents linked below.

- **Operational safeguards and review fixes (checkpoint 5):**
  - Migration `0004_operational_safeguards.sql`: atomic PostgreSQL fixed-window rate buckets with no direct runtime table access, and bounded expiry cleanup. Raw IPs/user IDs are replaced with secret-keyed digests in rate storage.
  - `/auth/*` and page POST requests are limited before the identity SDK; prefetch headers cannot bypass the proxy. Actions additionally limit the server-resolved user across sessions/organizations. Login, callback and logout budgets are separate. Rejections use 429 plus retry headers; missing configuration/database capability fails closed with 503.
  - `RATE_LIMIT_SECRET` is required whenever database-backed operations are enabled. It is set in Vercel's environment and generated by the disposable local test stack. `RATE_LIMIT_IP_HEADER` is deliberately unset until ingress overwrite and origin isolation are verified; an unset/invalid address uses a shared conservative bucket, not untrusted forwarded headers.
  - Allowlisted JSON operational logs replace raw error messages on handled mutation/callback failures. They exclude request content, tokens, cookies, URLs, emails and raw IPs. Framework/provider/access/database logs need separate deployment redaction; see the runbook.
  - `npm run ops:cleanup` is a one-shot, provider-neutral command using the restricted `DATABASE_URL`; it deletes expired sessions, invitations and rate buckets in bounded batches, preserving memberships and audit history. It has no public endpoint. A scheduler is documented but not activated. Random sign-in cleanup was removed, also resolving the observed flaky session-purge test.
  - Migration `0005_team_authorization_lock.sql` fixes two reproduced races: queued mutations by a demoted/removed owner and duplicate active invitations with different roles. Mutations serialize per organization and recheck ownership after waiting; invitation acceptance follows the same lock order. Existing duplicate pending links are reconciled, keeping the newest and auditing older revocations.
  - Workspace saves now enforce the configured MFA policy. A non-MFA privileged session sees a read-only view and step-up link. Invitation acceptance explicitly rechecks current-session email verification as well as the database email match.
- **Read-only views and MFA step-up (checkpoint 7):**
  - Read-only sessions get no inputs that would ignore them: the assistant page shows the configuration summary (`ConfigSummary readOnly`) instead of the tabbed forms; overview links read "Pogledaj"; onboarding links and the sidebar setup card are hidden; the sidebar says "Samo pregled".
  - The team page shows owner controls only when `canChange` (owner, and MFA when `AUTH_REQUIRE_MFA=true`); otherwise roles appear as chips and pending invitations without "Opozovi". The server actions still enforce the same rule.
  - `mfaStepUpPath(returnTo)` in `lib/auth/auth0.ts` builds the step-up link; the organization notice returns to `/org/<id>/` instead of `/account/`.
  - The local mock provider adds `auth_time`, so `max_age=0` step-ups validate as they would with Auth0.
  - On narrow screens, notices with a text link put the link below the message.
- **Organization data (checkpoint 8):**
  - Migration `0006_organization_data.sql`: `app.export_organization()` (owner), `app.leave_organization()` (any member; `last_owner` refused), and `app.delete_organization(confirm_name)` (owner; exact name after trimming). Each takes the organization row lock first and rechecks the role after it, like migration 0005.
  - Export: `GET /org/<id>/export/` returns `aisistent-podaci-firme-<date>.json` (`format: aisistent.organization-export`, `version: 1`) with organization, members (names, emails, roles), invitations (no token hashes), assistant configuration, knowledge, and activity. Owner only, MFA when required, refused when the browser marks the request cross-site, `Cache-Control: no-store`, budget `organization.export` (10 per hour per user), and an `organization.export` audit event.
  - Deletion: Server Action with the native form; owner, MFA when required, budget `organization.delete` (10 per hour). Memberships, configuration, knowledge, and invitations go by cascade; the organization's activity log is deleted too, and one `organization.delete` event without an organization (target = deleted id, actor, time) remains. User accounts are kept.
  - Leaving: Server Action from a confirmation dialog, budget `team.change`, `member.leave` audit event; no MFA needed because it only gives up access.
  - Navigation: "Firma" for every role (`/org/<id>/settings/`). On narrow screens the tab row uses rows of four, or three when six items fill them evenly. `/account/` shows "Napustili ste firmu" or "Firma i njeni podaci su trajno obrisani" afterwards.
- **Knowledge import (checkpoint 9):**
  - `lib/workspace/knowledge-import.ts` (pure, unit-tested): files up to 256 KB; UTF-8 (BOM optional), UTF-16 with BOM (Excel "Unicode text"), otherwise Windows-1250 (Excel's Serbian Latin CSV); files with NUL bytes (xlsx, pdf, images) are refused as binary. CSV follows RFC 4180 (quotes, doubled quotes, line breaks in quotes) with comma, semicolon or tab detected from the first line and an optional `Pitanje;Odgovor` header; a `.txt` file is a table when most lines contain a tab, otherwise question/answer blocks separated by blank lines (`P:`/`O:` and `1.` prefixes are removed).
  - Rows are skipped, never shortened, for a missing question or answer, a question over 120 or answer over 400 characters, a duplicate (case, spacing and final punctuation ignored, against the base and within the file), or the 200-entry limit. Control characters are removed and whitespace collapsed.
  - `components/workspace/KnowledgeImport.tsx`: "Uvezi iz fajla" on the knowledge page and its empty state (hidden for read-only sessions); format help, a Serbian file button (the browser's own button text follows the browser language), summary, first five entries, skipped rows with line numbers and reasons, and "Dodaj N odgovora". Adding re-checks duplicates and the limit against the current draft.
  - Since checkpoint 15 the preview lists every entry with a checkbox (all ticked) instead of the first five; "Izaberi sve" / "Poništi izbor" toggles them and "Dodaj N odgovora" counts the ticked ones.
  - Nothing new reaches the server: imported entries are ordinary draft edits, and `saveWorkspaceAction` still re-parses and size-checks every save (`parseDraft`, `checkDraftLimits`) under the database constraints. There is no separate audit event; an import appears as `workspace.save`.
- **Knowledge import from a web page (checkpoint 15):**
  - `lib/import/destination.ts`: `parseImportUrl` (http/https only, a missing scheme means https, no credentials, default ports only, fragment dropped, single-label and internal suffixes such as `.local` or `.internal` refused) and `isPublicAddress` (IANA special-purpose IPv4 ranges, multicast and reserved space refused; IPv6 must be global unicast `2000::/3` minus Teredo/IETF, documentation and 6to4 prefixes, so loopback, link-local, ULA, IPv4-mapped and NAT64 forms are refused).
  - `lib/import/fetch-page.ts`: `fetchPublicPage` uses `node:http`/`node:https` with its own `lookup`: every resolved address must be public or the connection is refused, and the socket connects to the address that was checked (one resolution per connection, so DNS rebinding cannot swap it). GET only, no cookies or credentials, `agent: false`, at most 5 redirects (each target parsed and checked again), one 10 s deadline, 2 MB for both transferred and decompressed bytes (gzip, deflate, br; a decompression bomb stops at the limit), status 200 and HTML, plain text or CSV only. Charset from the header, a `<meta>` tag, or UTF-8 with a Windows-1250 fallback.
  - `lib/import/web-knowledge.ts`: a bounded tolerant HTML parser (100 000 elements, depth 200; scripts, styles, templates, SVG and iframes skipped) and extraction in order: schema.org `FAQPage` JSON-LD, `<details>`/`<summary>`, `<dl>`, two-or-more-column data tables (a short table directly under a heading answers it), then headings or lines ending in "?" followed by text. Navigation, site header/footer, forms, sidebars and banner/dialog roles are skipped; `<main>` is preferred. At most 300 suggestions, fields capped one character past the limits so the preview reports them as too long. Text and CSV pages use the file import's parser.
  - `importKnowledgeFromUrlAction` (`app/(platform)/org/[organizationId]/actions.ts`): signed-in user, budget `knowledge.import` (20 per hour per user), MFA when required, owner/admin role checked in its own short transaction (the fetch never holds a database connection), then the fetch. It writes nothing; logs record only the operation and outcome (`denied` for refused or failed fetches), never the address. It is passed to the client through `WorkspaceEnvironment.importFromUrl`; the demo has no URL import.
- **Conversation records (checkpoint 13):**
  - Migration `0008_conversations.sql`: `app.conversations` (channel call/message, outcome booked/answered/handoff/unanswered, optional customer name, contact and summary, start/end times) and `app.conversation_messages` (ordered speaker/body, up to 500 per conversation). A composite foreign key keeps each transcript in its conversation's organization. Members read, owners and admins delete (RLS and grants); the runtime has no INSERT or UPDATE.
  - `app.record_conversation(organization, record jsonb)` is the only writer and has no grants: in M3 only the migration owner (tests) can call it. Give M4's ingestion role EXECUTE when it exists; never grant it to `aisistent_runtime`.
  - `organizations.conversation_retention_days` (7-730, default 90); `app.set_conversation_retention()` for owners with an `organization.retention_change` audit event; `app.purge_expired_conversations()` runs in `npm run ops:cleanup` (new `conversations` count in its output).
  - `app.export_organization()` now includes conversations with transcripts and the retention period; deleting an organization deletes its conversations.
  - UI: `/org/<id>/conversations/` lists stored conversations (newest first, search, `?c=<id>` opens one, deletion with confirmation for owners and admins with MFA when required, `conversation.delete` audit event); with none stored it keeps the example view. Firma has "Čuvanje razgovora" (30, 90, 180 or 365 days) for owners.
- **Account sessions (checkpoint 10):**
  - Migration `0007_account_sessions.sql`: `app.my_sessions()` (created, last refreshed, and expiry times of the user's unexpired sessions) and `app.end_my_sessions()` (deletes all of the user's session rows, returns the count, and records `auth.sessions_end` with the count and no organization). Both resolve the user from the `withUser` context, never from a subject the caller passes. No device, browser, or location data is collected.
  - `/account/` section "Prijave na uređajima": the list (times in Europe/Belgrade), advice for lost devices and suspected password leaks, and the button. `signOutEverywhereAction` (budget `account.sessions`, 10 per hour, no MFA because it only removes access) ends the sessions; the form then navigates to `/auth/logout`. Other devices are signed out on their next request.

All example business names, conversations, outcomes, and usage metrics are illustrative. There are no verified customer testimonials or security certifications.

## Draft state decision (M2)

One `WorkspaceDraft` object (`demo/lib/workspace/types.ts`) holds the whole example configuration. `DraftProvider` lives in the `app/(product)/layout.tsx` route-group layout, so onboarding and the workspace share it during client navigation.

- Storage: `sessionStorage` key `aisistent.workspace-draft.v1`. The draft survives navigation and reloads in the same tab and disappears when the tab closes. Nothing is sent to a server. The UI states this in the onboarding footer, workspace sidebar, and landing-page link.
- Loading: the draft is read after hydration, so prerendered pages show a loading state first.
- Errors: a stored value with an unexpected shape is discarded and the user sees a notice. If storage is blocked or a write fails, the draft continues in memory and a warning explains that a reload loses it.
- Validation rules live in `demo/lib/workspace/validation.ts` and are shared by onboarding and the workspace. The parser in `storage.ts` accepts only the current shape (`version: 1`); M3 should replace this with server-side validation and persistence rather than extend it.

## Known boundaries

- Conversations are scripted or rule-assembled text. There is no microphone, audio recording, live AI request, or telephony connection. The "reply preview" and example conversations are deterministic templates filled from the draft, not AI output.
- The workspace shows "Telefonska linija: Nije povezana"; no integration exists.
- The public `/workspace/` demo remains open and browser-local. `/org/<id>/` has server-side identity, organization storage and authorization when configured. Pricing, checkout, billing and subscription enforcement do not exist.
- The M1 landing dashboard preview (`DashboardPreview.tsx`) keeps its own fixtures and temporary knowledge editor; it is independent of the M2 draft.
- The app now needs a Node.js server; `npm run build` no longer produces `demo/out/`, so the private Sites static demo cannot be refreshed from this source as before. `demo/.openai/hosting.json` describes that retired static path.
- The metadata requests no indexing. Preview metadata and production indexing need an explicit launch decision later.
- The demo is not evidence that the proposed security architecture has been implemented or audited.

## Start locally

Use Node.js 22.18 or newer (the database scripts and tests run TypeScript directly through Node's type stripping); the current work was developed with Node.js 24. Run from the repository root:

```sh
cd demo
npm ci
npm run dev
```

Local URLs: [http://127.0.0.1:4310](http://127.0.0.1:4310), [/onboarding/](http://127.0.0.1:4310/onboarding/), [/workspace/](http://127.0.0.1:4310/workspace/).

Run validation from `demo/`:

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run start
```

`npm test` starts a temporary PostgreSQL 17 server from the binaries installed with the `embedded-postgres` dev dependency (no Docker needed), runs the migrations as a Render-like non-superuser owner, and tests tenant isolation through the restricted application login. On Windows the binaries are copied to a short path under the temp folder, because Windows cannot load their DLLs from very long directories. Set `PG_BIN_DIR` to use other PostgreSQL 17 binaries.

The app runs without any database or `.env`; database code activates only when `DATABASE_URL` (local) or `DATABASE_ADMIN_URL` plus `DATABASE_APP_PASSWORD` (Render) are set. `npm run start` serves the production build on `PORT` (default 3000). Use `package-lock.json` through `npm ci` to reproduce the dependency versions.

Sign-in with the real Auth0 tenant on this computer: `npm run dev:auth0` starts a temporary PostgreSQL database (discarded on Ctrl+C) and `next dev` at `http://127.0.0.1:4320` with the tenant settings from `demo/.env.auth0.local` (git-ignored, not loaded by `npm run dev`): `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, optionally `AUTH0_SECRET` and `AUTH_REQUIRE_MFA`. The Auth0 application needs `http://127.0.0.1:4320/auth/callback` as a callback URL and `http://127.0.0.1:4320/` as a logout URL. Stop other dev servers of the same checkout first. Checked on 2026-10-28 against Auth0's public `samples.auth0.com` with a dummy client: the account page offers sign-in, `/auth/login/` redirects there with `redirect_uri=http://127.0.0.1:4320/auth/callback` and scope `openid profile email`, the secret never appears in the output, and the temporary database is removed. A real sign-in needs the user's own tenant. `npm run dev:local-auth` stays the account-free option with a mock provider.

## Source guide

| Path | Responsibility |
| --- | --- |
| `demo/app/page.tsx` | Landing-page structure, mobile-menu state, links into the workspace |
| `demo/app/globals.css` | Shared tokens and landing design; M2 added status/danger tokens and `.visually-hidden` |
| `demo/app/layout.tsx` | Font, Serbian language, metadata, global styles |
| `demo/app/(product)/layout.tsx` | Route group that mounts the shared `DraftProvider` |
| `demo/app/(product)/onboarding/` | Onboarding frame, resume page, and `[step]` static routes |
| `demo/app/(product)/workspace/` | Workspace shell layout and the four workspace pages |
| `demo/components/Brand.tsx` | Wordmark shared by the landing page, onboarding, and workspace |
| `demo/components/ConversationDemo.tsx` | M1 scripted conversations, playback timer, accessible industry tabs |
| `demo/components/DashboardPreview.tsx` | M1 landing dashboard preview |
| `demo/components/workspace/DraftProvider.tsx` | Draft state, sessionStorage sync, notices, flash messages |
| `demo/components/workspace/sections/` | Industry, business, hours, and assistant forms used in both flows |
| `demo/components/workspace/onboarding/` | Onboarding frame, step component, resume redirect |
| `demo/components/workspace/views/` | Overview, conversations, assistant settings, knowledge pages |
| `demo/components/workspace/*.module.css` | `forms`, `shell`, `pages`, and `onboarding` styles |
| `demo/lib/workspace/` | Types, industry templates, validation, storage, steps, formatting, example conversations |
| `demo/next.config.ts` | Static security headers and routing options |
| `demo/proxy.ts`, `demo/lib/security/content-security-policy.ts` | Per-request nonce Content-Security-Policy |
| `demo/components/ProgressFill.tsx` | Progress bar fill sized through the CSSOM (no inline style attributes) |
| `demo/app/not-found.tsx`, `demo/app/error.tsx`, `demo/app/global-error.tsx` | Serbian 404 and error pages styled with global classes |
| `demo/app/api/health/route.ts` | Liveness endpoint for Render |
| `demo/db/migrations/` | Ordered SQL migrations; never edit an applied file, add a new one |
| `demo/lib/db/config.ts` | Role names and connection-string derivation (restricted runtime vs. owner) |
| `demo/lib/db/context.ts` | `withUser` / `withOrganization` transactions with RLS context |
| `demo/lib/db/repositories.ts` | Tenant-scoped data access |
| `demo/lib/db/migrator.ts`, `demo/scripts/db/migrate.ts` | Migration runner and the deploy command |
| `demo/lib/db/pool.ts` | Shared pool for the application login, or null without a database |
| `demo/tests/db/` | PostgreSQL test harness and integration tests |
| `demo/tests/recovery/` | Separate synthetic logical dump/restore rehearsal; requires PostgreSQL 17 client tools |
| `demo/db/migrations/0002_auth_sessions.sql` | Encrypted session table and its access functions |
| `demo/lib/auth/auth0.ts` | Auth0 client (or null when not configured), hooks, `safeReturnPath`, MFA settings |
| `demo/lib/auth/session-store.ts` | PostgreSQL session store with hashing and AES-256-GCM |
| `demo/lib/auth/account.ts` | `getCurrentAccount()` for Server Components and Actions |
| `demo/app/(platform)/account/` | Account page and the create-organization Server Action |
| `demo/components/account/` | Account styles and the organization form |
| `demo/tests/support/local-auth-stack.ts`, `demo/scripts/dev/local-auth.ts` | Local database + mock identity provider + `next dev` |
| `demo/tests/e2e/login.test.ts` | End-to-end sign-in, session, and logout tests |
| `demo/app/(platform)/org/[organizationId]/` | Organization layout (load + membership check), save Server Action, workspace and onboarding pages |
| `demo/components/workspace/WorkspaceEnvironment.tsx` | Demo vs organization paths, name, and role for shared components |
| `demo/components/workspace/OrganizationDraftProvider.tsx` | Server-backed draft context with debounced, serialized saves |
| `demo/lib/workspace/persistence.ts` | Draft ↔ stored configuration, size limits, save result type |
| `demo/tests/unit/` | Pure-function tests (`npm test` runs these with the database tests) |
| `demo/db/migrations/0003_team_management.sql` | Invitations, roles, removal, member list, audit log view |
| `demo/lib/db/team.ts` | Team operations and `TeamError` codes |
| `demo/app/(platform)/org/[organizationId]/(shell)/team/`, `.../activity/` | Team page with Server Actions; activity log |
| `demo/app/(platform)/invite/[token]/` | Invitation preview and acceptance |
| `demo/components/workspace/team/` | Team view and styles; `OrganizationView` for the Firma page |
| `demo/db/migrations/0006_organization_data.sql` | Organization export, leaving, and deletion functions |
| `demo/app/(platform)/org/[organizationId]/(shell)/settings/` | Firma page with leave and delete Server Actions |
| `demo/app/(platform)/org/[organizationId]/export/route.ts` | JSON export download for owners |
| `demo/components/workspace/views/OrganizationOverviewView.tsx`, `demo/lib/workspace/organization-overview.ts` | A real firm's overview and its "Šta dalje" steps; `OverviewView` stays for the demo |
| `demo/lib/observability/`, `demo/instrumentation.ts`, `demo/instrumentation-client.ts` | Error reporting: the privacy rules (`reporting.ts`) and all Sentry code |
| `demo/lib/workspace/knowledge-import.ts` | Knowledge file decoding and parsing (CSV/text) |
| `demo/components/workspace/KnowledgeImport.tsx` | Knowledge import panel (file or web page) with a checkbox preview |
| `demo/lib/import/` | URL import: destination policy, SSRF-safe page fetch, HTML question/answer extraction |
| `demo/db/migrations/0007_account_sessions.sql`, `demo/lib/db/sessions.ts` | The user's own session list and sign-out on all devices |
| `demo/db/migrations/0008_conversations.sql`, `demo/lib/db/conversations.ts` | Conversation records, retention, cleanup, export |
| `demo/components/workspace/views/StoredConversationsView.tsx`, `.../(shell)/conversations/` | Stored conversations page and delete action |
| `demo/components/account/SignOutEverywhereForm.tsx` | Sign-out-everywhere form that finishes at `/auth/logout` |
| `demo/components/support/SupportChat.tsx`, `demo/lib/support/faq.ts` | Website help chat (bottom right on the landing, account and 404 pages) and its prepared answers; no AI or server calls until M4 |
| `demo/vercel.json`, `demo/app/api/cron/cleanup/route.ts`, `demo/lib/operations/cleanup.ts` | Vercel region and daily cleanup cron, the protected cron route, and the cleanup shared with `npm run ops:cleanup` |
| `demo/scripts/db/supabase-setup.ts`, `demo/lib/db/supabase-setup.ts` | `npm run setup:supabase`: migrations, app login check and the `.env.vercel.local` file for Vercel's import, run on the user's computer |
| `demo/lib/db/config.ts` (`connectionOptions`, `poolSize`) | TLS verification with `DATABASE_CA_CERT` and the per-instance pool size |
| `demo/AGENTS.md` | Next.js-generated guidance for the installed version |

Read [PRODUCT.md](../PRODUCT.md) for current requirements, [MILESTONES.md](MILESTONES.md) for acceptance criteria, and [security-and-billing.md](architecture/security-and-billing.md) before adding protected data or payment features. The older [Serbian plan](../ai-asistent-plan.md) contains future proposals; its planned monorepo structure is not the current file tree.

## Verification record

### Account deletion and activity log retention (2026-12-22)

**Why.** The two gaps in personal data that needed no provider account: a person could not delete their own account, and the activity log was kept forever. The user asked for the first; the second was offered with it.

**Account deletion (migration `0014_account_deletion.sql`):**

- **Page.** "Brisanje naloga" on `/account/`. The person repeats their address. MFA is needed where `AUTH_REQUIRE_MFA` is on, also for members who otherwise never need it, because the deletion cannot be undone.
- **Only owner.** The only owner of a firm is refused and sees which firms, with links to "Tim" and "Firma". The database checks this after locking the firms, so two owners leaving at once cannot orphan one.
- **What goes, in one transaction.** The user record, memberships, every session, and accepted invitations (they hold the address). Each firm's log gets `member.leave` without a name, and one `account.delete` event keeps only the deleted random id, so a restore can be reconciled.
- **What stays.** What the person entered for a firm, with no link to them. An unaccepted invitation to their address stays until it expires (7 days).
- **The sign-in at Auth0.** The identity waits in `app.identity_deletions`. `lib/auth/identity-deletion.ts` removes it after the response, and the daily job retries. Off until a separate Auth0 application is configured (runbook "Account deletion"); until then it stays queued, and the page says it is deleted later. A person who signs in again gets a new empty account and keeps the identity.
- **Race fixed.** `getCurrentAccount()` recreates a missing user record. It now reads the session again first, so a request already under way cannot bring a deleted account back.

**Activity log (migration `0015_audit_retention.sql`):** the daily cleanup removes events older than 365 days. The activity page says so, and names every action in Serbian (several showed their code before). The period is the agent's proposal, for the user and the lawyer to confirm.

**Before the migrations are applied** (Vercel deploys a merge at once): the page has no deletion section and the cleanup answers 200 (`lib/db/missing-migration.ts`). Checked by removing both migrations' functions from a running stack.

**Checks, all local:** typecheck; 182 unit, 138 database, 37 HTTP and 11 recovery tests (PostgreSQL 17.12 client tools); the voice worker's typecheck and 17 tests. In a browser at 1440, 390 and 320 px: no horizontal overflow and no console errors.

**Not verified:** a deletion against the real Auth0 tenant. Auth0's documentation cannot be reached from here; the address, the encoded id and the token request match Auth0's own SDK (`auth0` 7.11.0). What Auth0 answers for a user who is already gone is not described there; the code accepts any success and 404.

**Dependencies:** `npm audit` reports low and moderate findings in build and utility packages (`minimatch`, `glob`, `semver`), under the CI limit (`high`). Not changed here.

### Landing rebuild after the critique (2026-12-22)

**Why.** The user asked to apply everything left from the critique of 2026-12-08, except what is not needed or would make the site worse. A first version from 2026-12-09 was lost with its container before it was committed; this is the second build of the same plan, committed in parts.

**The landing (`app/page.tsx`, `app/globals.css`):**

- **Hero (F1, F14).** A product card replaces the orb: a short call, then the request it leaves for the team. The assistant says it is an AI and leaves the final confirmation to the salon. The names and the masked number are labeled as invented. The lines rise in once and stop; nothing loops.
- **Order.** Hero, simulation, how it works, channels, workspace, handoff to the team, questions, closing.
- **Copy (F5-F7, F12).** Slogans became plain statements of what happens. The FAQ says that the page's conversations are pre-written, that the firm workspace already answers with an AI model in testing, and that phone numbers and voice come later.
- **Channels.** "Chat za sajt" is "U testiranju"; WhatsApp and email are "Planirano"; the violet accent and the duplicate transcript link are gone.
- **One system.** One heading pattern, one button shape, the same page edges for every block (1140px), a plain header bar, and a light closing band. `--text` (`#4a5670`, 7.4:1) is the color of paragraphs.

**The demo workspace (F8, F9):**

- `/workspace/?primer`, the landing's link, loads the full example into an empty tab. A started draft is never replaced. Demo only.
- The sidebar card and the checklist count the same five steps as the onboarding.

**Accessibility, landing and app:**

- The keyboard focus outline was about 2:1 in the app and 2.5-3:1 on the landing. `--focus-ring` is now `#4676ee`, at least 3.7:1 on the light surfaces, and every outline uses it.
- No text is smaller than 12px in any stylesheet (it was 10-11px in badges, chips and small labels). On 320px phones the onboarding badge wraps, and its exit button is 44px.

**Rejected on purpose:**

- F16, a current-section mark in the header: the header scrolls away with the page.
- F15, the empty area under the setup panel: one clear task is fine there.
- The taste skill's own layout rules: a picture and scroll effects in every section, 120px margins, 280 words for the whole page, 7:1 for small notes.

**Checks:**

- `npm run typecheck`; 306/306 (175 unit, 131 database) and 36/36 HTTP tests, as the `nobody` user; `npm run build`.
- **The demo jump** at the eight sizes of the previous record: the start button is on screen on all of them. The short-screen offset is now -222px.
- **Tap targets:** none under 44px at 390 and 320px, with the phone menu open. **Keyboard:** every tab stop of the landing is on screen with a 3px outline, at 1440 and 390px.
- **Overflow and overlap:** none at 320, 360 and 390px on the home page, the onboarding and the demo workspace. No console errors.
- **Lighthouse 13.7:** desktop 100/100/100/60, mobile 97/100/100/60 (95 in an earlier run; blocking time varies in this container). LCP 1.1 s, CLS 0.006 on mobile. SEO is 60 because of `noindex`, which is intended.
- **impeccable 4.13.4 on the home page:** 2 findings at 1440 and at 390px (15 and 23 before, with an older version). Both are chat bubbles drawn inside a panel.
- **taste-skill checker** (the version of 2026-12-22): 44 FAIL and 20 WARN at 1440, 32 and 14 at 390. It has more checks than on 2026-12-09, so the numbers cannot be compared. Three findings were real and are fixed: the focus contrast, a heading cut by the first screen at 1440x900, and a heading on three lines. Its "focus on something you cannot see" findings are false (see Keyboard above). It ran before those fixes and was not repeated.

**Not run:** `npm run test:recovery` (no database change); a screen reader; the live site.

**Next:** proposal 6 (social image, legal footer links) still waits for the lawyer.

### Quick design fixes from the critique (2026-12-09)

**Why.** On 2026-12-08 the user asked for an impeccable critique of the site, with the Emil Kowalski animation skills and the taste skill, and for no changes until they had seen it. The report scored the landing 26/36 on Nielsen's heuristics (72 %, "Good"), and listed findings F1–F16. The user then accepted the recommendation: first the quick fixes that keep the look (option "1b"), then the hero (F1) once they choose its direction.

**What changed:**

- **F2, the demo jump.** "Isprobajte demo" used to land with about 200 px of the previous section on screen and the start button below the fold, because two offsets added up (`scroll-padding-top: 108px` and the simulator's `scroll-margin-top: 100px`; the landing header is not sticky).
  - Now the landing uses no scroll padding (`html:has(.site-header)`). Other pages keep 108 px.
  - The simulator heading lands 24 px from the top, with the start button on screen.
  - On desktop screens shorter than 820 px the jump lands at the industry tabs.
- **F3 and F4, misleading icons.** "Za vaš posao" lost its chevron (it opens no menu). "Kako radi?" lost its play icon (there is no video) and ends with a down arrow.
- **Contrast.** The "ai" mark in the simulator's transcript footer went from `#7182a0` (3.9:1) to `--secondary-text` (5.3:1).
- **Tap targets.** Every landing link and button is at least 44 px tall on phones:
  - the logo and the header button;
  - "Kako radi?";
  - "Pogledajte primer razgovora sa transkriptom";
  - the dashboard preview's tabs;
  - "Pogledajte primer";
  - the footer links, logo and "Na vrh".

  Links inside text get the height from padding with an equal negative margin, so the layout does not move. The phone footer's links are now centred like the rest of the footer.
- **Motion (Emil Kowalski's review):**
  - easing tokens `--ease-out` and `--ease-in-out`;
  - hover lifts only for a mouse;
  - a press state on buttons (`scale(0.97)`, 160 ms);
  - progress bars scale with `scaleX` instead of animating `width` (`ProgressFill`, also the workspace setup bar);
  - the phone menu settles in over 200 ms (`@starting-style`);
  - FAQ answers open with a 200 ms height and fade where the browser supports `interpolate-size`;
  - reduced motion now removes movement but keeps colour and fade transitions.

  The rules are in `demo/DESIGN.md` ("Motion", "Section jumps", "Tap targets").

**Checks:**

- `npm run typecheck`, `npm test` 306/306 and `npm run test:e2e` 36/36 (database and HTTP suites as the unprivileged `nobody` user, the HTTP suite from a writable copy), and `npm run build`.
- **The demo jump** was measured with Playwright at 1440x900, 1280x820, 1536x730, 1366x650, 1024x768, 800x1000, 390x844 and 360x740. On every size the start button is fully on screen after the jump; the other section headings land 65–110 px from the top.
- **Tap targets:** none under 44 px on the landing at 390 and 320 px.
- **impeccable detector:** home 16 → 15 at 1440 and 24 → 23 at 390; the low-contrast finding is gone. What remains is 10 px text and nested cards inside the illustrations.
- **Lighthouse (mobile home):**
  - accessibility, best practices and SEO are 100/100/60;
  - performance was 93–97 over three runs (99 before); LCP 1.1 s and CLS 0.025 did not change;
  - the difference is total blocking time, which varies in this container, and the change adds no JavaScript.
- **Motion in the browser:**
  - the simulation's progress bar reads `matrix(0.16, …)` mid-call;
  - the workspace setup bar is `scaleX(0)` when empty and full width when complete;
  - the phone menu is at opacity 0.6 and −3 px 40 ms after opening, and settled by 440 ms;
  - an FAQ answer is mid-height 60 ms after opening;
  - with reduced motion the orb has no animation, and buttons transition only colours, fades and shadows.
- No console errors on the home page.
- **taste-skill checker** (`--quick`, 1440 and 390): 92 FAIL and 47 WARN before, 90 FAIL and 32 WARN after. Every tap-size finding is gone (2 FAIL, 15 WARN), and one centre-axis finding (the footer links). Most of the rest are that skill's own layout rules, which the report did not recommend (sections exactly one or two screens tall, 7:1 body text), or focus findings checked by hand as false: the focus ring is visible.

**Not done (waiting for the user's choice):**

- F1, the hero, and with it the orb's endless float (taste and WCAG 2.2.2 want a pause or a stop), the tilted chips (F14) and the chip covering the caption on phones.
- F5–F7 and F12, the copy.
- F8, the 5 onboarding steps against "0 od 4".
- F9, the empty demo workspace.
- F10, F11, F15 and F16.
- One button look for "Isprobajte demo".
- Heading sizes by level.
- 10 px text in the illustrations.

**Not run:** `npm run test:recovery` (no database change); the live site.

### Legal drafts for the lawyer (2026-12-07)

**What was written.** At the user's choice (option 1 of the next steps), there are five Serbian drafts and an English README. They were first committed to `docs/legal/` on the working branch, although the repository is public. On 2026-12-22 the user chose to take them out of the repository, and they got the files. `docs/legal/` is now ignored by git. There is no app change.

**After the lawyer approves.** The agent takes the approved texts from the user and:
- fills in the company data;
- builds the `/privatnost/` and `/uslovi/` pages;
- adds links in the footer, the sign-in path, the website chat and the help chat (design proposal 6);
- records the version and time of acceptance when a firm is created;
- adds a field for the firm's own privacy notice link in the chat settings.

**The data inventory** was built from:
- the migrations (every table and column with personal data);
- the cleanup job and the session lifetimes (3 days, 12 hours of inactivity);
- the rate-limit keys (HMAC, no addresses);
- the cookies (`__session`, `__txn_*`, `aisistent_last_org` for 90 days) and browser storage;
- the chat notices;
- the risk register and the provider regions in the runbook.

**The legal references** come from a web search on 2026-12-07 and need the lawyer's confirmation:
- ZZPL Articles 45, 47 and 52;
- the 2019 country list naming the US only under Privacy Shield;
- Article 160 of the Law on Electronic Communications (2023) for cookies.

**Gaps found while writing.** They are listed in section 7 of the inventory and are not built:
- no deletion of a user account;
- no retention period for the activity log;
- no record of accepting the terms;
- no contact address on the company's domain;
- provider retention periods to confirm;
- clinics' callers may mention health data, which is a special category (question 8 for the lawyer).

**Checks:** no code changed, so no tests were run.

### Dependency audit on PR aionogi/aisistent#10 (2026-12-07)

**Why CI failed.** All tests and the build passed; only the `npm audit --omit=dev --audit-level=high` step failed. New advisories covered the `glob` 14.0.3 and `minimatch` 11.0.3 that the October override kept inside `@sentry/bundler-plugins`, Sentry's build helper, which the app does not run (`withSentryConfig` is not used):
- `minimatch`: high;
- `glob`: moderate.

**Fix.** The override now pins three packages, still only inside that package:
- `glob` 14.0.6 (2026-11-12);
- `minimatch` 11.0.9 (2026-11-16);
- `brace-expansion` 5.0.13 (2026-11-11).

Newer releases were skipped because they are under two weeks old.

**Audit result.** Before: 1 high and 4 moderate findings. After: 0 high, 0 moderate and 5 low. All five low findings come from one `minimatch` advisory (GHSA-3924-r96c-gp9w), fixed in 11.0.10 (2026-11-30).

**Next.** After 2026-12-14, raise the `minimatch` pin to 11.0.10 and check that `npm audit` shows 0 findings. Moving `@sentry/nextjs` to 11.23.0 would also clear them, but it needs a real Sentry payload read first (see the Sentry record).

**Checks:**
- `npm run typecheck`;
- `npm test` 306/306;
- `npm run build`;
- `npm ls` shows the three pinned versions.

### Design changes chosen by the user (2026-12-07)

**What changed:**

- **One main action.** The landing page says "Isprobajte demo" in the header, the hero and the closing section. The other links are text links:
  - "Podesite svog asistenta" and "Otvorite demo radni prostor" under the dashboard;
  - the channels section lost its dark "Započnite podešavanje" and "Pogledajte demo" buttons.

  On screens up to 400 px the header button drops its arrow, and up to 370 px it hides (the hero button is just below).
- **No jump while loading:**
  - the phone header row of the workspace no longer stretches while the page is short (`grid-template-rows: auto 1fr`);
  - the demo shows a grey placeholder for the setup card until the tab's draft is read;
  - the onboarding stepper always has its "Korak N od 5" line on phones.
- **Larger text.** Landing notes, captions, FAQ and footer went from 10–11 px to 12–15 px. The simulation transcript is 14 px. The illustrations have no text under 10 px. Workspace tab labels on phones are 12 px.
- **"Pomoć" on phones** is a 52 px round icon button; screen readers still hear "Pomoć".
- **Fewer template patterns:**
  - the step numbers 01–03 are gone;
  - the orb's inner ring has a neutral shadow instead of a colored glow;
  - the overview's setup panel has its icon beside the heading and a divided list instead of a box inside the panel;
  - paragraphs use `text-wrap: pretty`, and FAQ answers are at most 68 characters wide.
- **Named border colors.** Seven recurring values are now CSS variables (`--focus-ring`, `--border-control`, `--border-selected`, `--border-field`, `--border-input`, `--pending-border`, `--hover-surface`), used everywhere and listed in `DESIGN.md`.

**Checks:**

- `npm run typecheck`, `npm test` 306/306, `npm run test:e2e` 36/36, `npm run build`.
- Lighthouse, mobile: home 99/100/100/60, workspace 92/100/100/60 (was 85), onboarding 91/100/100/60 (was 84); CLS 0.025 on each.
- A layout-shift trace with a 4× slower CPU and a slow network: workspace 0.204 → 0.025, onboarding 0.193 → 0.025.
- impeccable: home 40 → 16 findings, all inside illustrations; workspace 2 → 0; source advisories 509 → 435.
- No horizontal overflow at 320, 360, 390, 412 and 768 px.
- The onboarding start still redirects to the first step, with no console errors.
- Screenshots on desktop and an iPhone 13 were reviewed.

**Not run:** `npm run test:recovery` (no database change), and the live site (not reachable from here).

### Favicons and the channel card's name (2026-12-07)

After the review, the agent made two fixes that change no design:

- **Icons.** `app/favicon.ico` (16, 32 and 48 px) and `app/apple-icon.png` (180×180, square). Both were rendered from `app/icon.svg` with Chromium. `proxy.ts` skips them like `icon.svg`.
- **Link name.** The home page's "Telefonski asistent" link lost its `aria-label`. Its name is now its visible text.

Checks:

- `npm run typecheck`;
- `npm test`: 306/306;
- `npm run test:e2e`: 36/36;
- `npm run build`;
- on the built site, `/favicon.ico` and `/apple-icon.png` answered 200, and the page head links all three icons;
- Lighthouse accessibility and best practices on the home page: 100 and 100, with the label check passing;
- Playwright names the link "Telefonski asistent Isprobajte simulaciju".

### Launch-readiness review (2026-12-07)

These checks ran against a local production build (`next start`). The live site and the Figma MCP server cannot be reached from the agent's network, and the "taste" and Emil Kowalski skills are not installed. The impeccable command-line tool (4.10.0, engine `@impeccable/cli-linux-x64`) ran instead.

- **Lighthouse 13.6, mobile, performance / accessibility / best practices / SEO:**
  - home: 100 / 100 / 100 / 60;
  - demo workspace: 85 / 100 / 100 / 60;
  - onboarding: 84 / 100 / 100 / 60.
  - SEO is low only because of `noindex`. The two lower performance scores come from CLS 0.20 and 0.19: `DraftLoading` is replaced by the page after hydration.
- **impeccable `detect` on the rendered pages:**
  - home: 40 findings, mostly text under 12 px in the mockups, with some in real notes and the footer;
  - workspace: 2 findings;
  - onboarding: none.
- **impeccable on the source:** 509 findings, almost all colors, font sizes and radii outside `demo/DESIGN.md`.
- **Crawl:**
  - a rendered Playwright crawl of 11 pages found no broken links and no console errors, and every home-page anchor has its target;
  - an iPhone 13 shows no horizontal overflow;
  - `/favicon.ico`, `/apple-icon.png`, `/robots.txt` and `/sitemap.xml` return 404, and there are no Open Graph tags.
- **Code review of the four security questions:**
  - no `localStorage` anywhere;
  - the Auth0 session cookie is `HttpOnly`;
  - the client access-token endpoint is off;
  - roles are enforced in the database functions, with end-to-end refusal tests;
  - `/auth/login` is limited to 30 a minute per address.
- No code changed. The documents changed: `docs/launch-readiness.md`, runbook "Auth0 sign-in protection", R4 marked resolved and R26 added in `docs/security/m3-evidence.md`, and M4 in `docs/MILESTONES.md`.

### Voice test call (2026-12-01)

- **App, unit `tests/unit/voice.test.ts` (5 tests):** voice stays off unless every setting is present and well formed; the call token admits one person to one room for ten minutes and dispatches the worker; a call always opens by saying an AI answers, and its instructions are for speech; the worker's report is checked before anything is stored; the cost estimate and the LiveKit origins for the CSP.
- **App, database `tests/db/voice.test.ts` (5 tests):** an editor starts a call and the worker opens it once and gets the firm's data; an expired session cannot be opened; finishing stores a "Probni poziv" conversation once, and an unopened or old session refuses; usage counts toward the daily total and a finished call records a request; the runtime cannot read or change sessions directly.
- **App, HTTP (1 new test):** an owner gets a one-room token; the worker opens the session once with its secret (a wrong secret is refused); the finished call is stored. The CSP assertion includes the LiveKit origins.
- **Worker (`voice/`, 17 tests):** settings and their messages (names only); the site client (secret, no redirects, retries on failures but not on refusals); transcript bounds and usage totals; Azure SSML escaping, the request and PCM frames, and a refusal without the response body. `npm run typecheck` passes; `npm audit --omit=dev` reports 7 moderate findings and no high ones (see `docs/ci/README.md`).
- **Worker against a local LiveKit server** (LiveKit 1.12.0 in dev mode; 1.9.1 and 1.11.0 rejected the dispatch fields that `livekit-server-sdk` 2.20 sends, which LiveKit Cloud is expected to accept): with a stand-in site, the worker was dispatched to `test-call-<uuid>`, opened the call, started the session, and on the caller's exit or a provider failure reported the transcript and usage and deleted the room, so the caller was disconnected (reason "room deleted").
- **Browser, end to end** (Chromium with a fake microphone; the signed-in local stack with voice on; local LiveKit; the worker with fake provider keys): "Probni poziv" → "Započni probni poziv" → "Povezujem…" → "Čekam da se Lena javi…" → "Slušam" (the worker joined), then, after the speech providers failed, "Poziv je završen." with "Asistent se nije javio…". The app logged `startTestCallAction`, `POST /api/voice/session/` 200 and `POST /api/voice/finish/` 200; no console errors (no CSP violation).
- **Validation:** `npm run typecheck`; `npm test` 306/306; `npm run test:e2e` 36/36; `npm run build`. Not run here: `npm run test:recovery` (CI runs it).
- **Not verified:** speech recognition, speech and the model's spoken replies, because Soniox, Deepgram, Azure and Anthropic cannot be reached from here and no accounts exist; real latency and Serbian understanding; LiveKit Cloud itself.

### Requests for the team (2026-11-30)

- **Unit, `tests/unit/requests.test.ts` (5 tests):**
  - phone numbers in the customer's own messages start an extraction; sizes, dates and the assistant's numbers do not;
  - parsing keeps a request only when every field holds up and the customer wrote that phone number;
  - the conversation is fenced as data;
  - Serbian plurals of open requests;
  - the JSON request sends `json_schema` at low effort and returns null for non-JSON or a refusal.
- **Database, `tests/db/requests.test.ts` (5 tests):**
  - one request per conversation, updated on later turns; the conversation gets the name, phone and "Za vaš tim";
  - checks again in the database; no request through an unknown or foreign token;
  - test requests for editors' own test conversations only;
  - any member marks done or reopens, audited, nobody outside;
  - no direct writes, the export holds requests, deletion cascades.
- **Capture, `tests/db/capture.test.ts` (4 tests):**
  - the request is read from the stored conversation, and its usage is counted;
  - no phone number means no provider request; a made-up number or a spent budget stores nothing;
  - provider failures are swallowed;
  - a member's context records nothing.
- **HTTP (1 new test):** a visitor message with a name and phone becomes an open request after the reply. The overview says "1 otvoren zahtev", and Razgovori with `?filter=open` shows the card and the `tel:` link. A member marks it done through the Server Action (`handled_by` is that member), and the list then says "Zahtev rešen".
- **Browser** (`npm run dev:local-auth`, desktop and iPhone 13): the request card, "Označi kao rešeno" and "Vrati u otvorene", the filter count, no horizontal overflow, no console errors.
- **Validation:** `npm run typecheck`; `npm test` 296/296; `npm run test:e2e` 35/35; `npm run build`. Not run here: `npm run test:recovery` (CI runs it).

### Preview page for the website chat (2026-11-29)

- **Unit:**
  - `frame-ancestors` is `'none'` for every page but a known chat, which always allows `'self'` plus its valid origins;
  - `widget.js` marks its root for removal.
- **Database:** the chat turns on with no website, its frame list is empty, and it opens; the other origin and limit checks are unchanged.
- **HTTP, new test:**
  - the preview first says the chat is not set up;
  - the native "Kanali" form turns the chat on with no website;
  - Kanali links to the preview, which shows the firm's name and services;
  - the chat page then allows only `'self'`;
  - a member of another firm gets 404 on the preview.
- **Browser** (`npm run dev:local-auth`, 1280 px and iPhone 13):
  - the switch says "za sada samo na probnoj stranici";
  - the preview shows placeholders for an empty firm, and its chat button opens and answers;
  - after "Nazad na Kanali" no chat button remains;
  - no horizontal overflow on the phone, no console errors.
- **Validation:** `npm run typecheck`; `npm test` 282/282; `npm run test:e2e` 34/34; `npm run build`.

### Sixth real-model evaluation and pull request (2026-11-29)

The user's sixth run (`claude-haiku-5-5`, effort `medium`) passed 24 of 27. The Cyrillic case answered in Cyrillic with nothing kept back, so the earlier `[incomplete]` was one-off. There was no English and no self-talk. The tones sounded as intended: "Nema na čemu, vidimo se u petak! 👋", formal Vi, and one-line concise answers.
- **Remaining:**
  - Booking for "tomorrow" still names the weekday in the professional and concise tones ("Sutra je sreda… u radnom vremenu"). The user accepts this for now; a Claude Sonnet 5.5 comparison would show whether it is Haiku's habit.
  - The closed-day reply "Nedeljom ne radimo, tako da termin u nedelju nije moguć" was flagged by an over-strict check, now relaxed.
- The user asked to open the pull request.
- **Validation:** `npm run typecheck`; `npm test` 282/282; `npm run test:e2e` 33/33; `npm run build`; `npm audit --audit-level=high` with no vulnerabilities. Not run here: `npm run test:recovery` (CI runs it).

### Fifth real-model evaluation (2026-11-29)

The user's fifth run (`claude-haiku-5-5`, effort `medium`) passed 23 of 27, with no English and no self-talk.
- **Misses:**
  - two booking replies still name the weekday ("Sutra je sreda…"), which the user accepts;
  - the warm thanks ran 21 words;
  - the Cyrillic question ended `[incomplete]`: both replies were kept back by `reply-check.ts`, or the model returned no text.
- The run did not show which, so `ProviderReply.rejected` now carries the kept-back replies (never shown, stored or logged by the app). The evaluation prints them as "odbijeno, klijent ovo ne vidi" and names the case "oba odgovora odbijena".
- **Next:** the user's next run shows the Cyrillic case's rejected text. If it is a script self-correction, relax the "every word in Cyrillic" rule. Comparing `claude-sonnet-5-5` would show whether the weekday habit is Haiku's.

### Fourth real-model evaluation: one reply in English (2026-11-29)

The user's fourth run (`claude-haiku-5-5`, effort `medium`) passed 22 of 27. The user judged the remaining word-count and single-word misses acceptable ("Srdačan" thanks at 25 words, "termin" in Latin inside a Cyrillic reply, a 47-word closed-day answer, and "Sutra je sreda" once in a booking). The one real fault: "Kratak i jasan" answered a Serbian booking question entirely in English ("Tomorrow is Wednesday… Could I have your name and phone number…"). The instructions are in English, and the model slipped into their language.
- **Changes:**
  - The instructions now open with the language rule: reply in the customer's language, by default Serbian, and never in English unless the customer writes in English.
  - `answersInEnglish` in `lib/assistant/reply-check.ts` flags an English reply to a customer whose message clearly is not English (diacritics, Cyrillic or common Serbian words, and no English words). `replyToCustomer` retries it like self-talk, then falls back. English-speaking customers are untouched.
  - The evaluation checks that each reply is in the customer's language.
- **Validation:** `npm test` 282/282. The user's next real run checks the change.

### Third real-model evaluation: self-correction leaked (2026-11-29)

The user's third run (27 cases, `claude-haiku-5-5`, effort `low`) passed 24.
- **Booking replies:** "Može, sutra u 10 h može da se dogovori." no longer explains. The two-turn booking and the concise hours also read well.
- **Srdačan booking leaked self-correction:** the model wrote "Sutra je sreda…", then "Wait, I must not mention day/date or working hours when within hours. Correct version:" and a second reply, all in the visible text.
- **Cause:** per the Haiku 5.5 guidance, at `low` effort the model can skip thinking entirely, so it drafted and corrected in the open. The quoted bad example in the style rule likely primed the draft.
- **Changes:**
  - Effort is now `medium` (the model's default), configurable with `ASSISTANT_EFFORT` (low, medium, high); `max_tokens` is 4000 to leave room for thinking.
  - The quoted bad example is removed. The style rule asks for the finished reply only, never notes, drafts or corrections.
  - Rule 10, from the same guidance, keeps the rules for the whole conversation.
  - `lib/assistant/reply-check.ts` detects self-talk. `replyToCustomer` then asks once more, and after a second such reply returns no text, so the caller's fallback sentence is shown. Usage counts both requests.
  - The evaluation flags self-talk. "Kratak i jasan" allows 30 words, since asking for a name and number takes a second sentence. "nismo otvoreni" counts as closed.
- **Validation:** `npm test` 282/282 (new unit tests: the retry and fallback, English replies untouched, effort setting). The user runs the real evaluation again.

### Second real-model evaluation, tones (2026-11-29)

The user ran the 27 cases with `claude-haiku-5-5`: **24 passed**.
- **Tones worked:**
  - "Srdačan" opened with "Ćao!", used one emoji in light moments ("Super, hvala vam! Vidimo se u petak. 👋") and none with the complaint;
  - "Profesionalan" stayed formal and short;
  - "Kratak i jasan" answered the hours in one line.

  Cyrillic, the warranty question, prices, complaints, injection and off-topic cases passed.
- **Still wrong in all three booking cases:** the reply restated the weekday and the hours ("Sutra je sreda, a radimo od 08:00 do 17:00, pa 10 h može"). One reply said "Da bih zakazao termin", and the concise one used the English word "team".
- **Changes:**
  - The booking rule now says to answer a time within working hours with only "it can be arranged", without the weekday, date or hours, and never to say that the assistant books.
  - The language rule forbids mixing in words from another language.
  - New checks flag English words and "zakazaću"/"da bih zakazao".
- Unit tests 281/281. A third real run is the user's next step.

### First real-model evaluation (2026-11-27)

The user ran `npm run eval:assistant` with `claude-haiku-5-5` (personal test key, local file): **18 of 20 passed, about $0.0034**.
- **Script mixing (real fault):** a Cyrillic question got a reply that switched to Latin halfway ("Ако желите termin, recite mi…"). The instructions now say to keep one script for the whole reply and to transliterate the business's details. The check now fails any Latin word except "AI".
- **Motorcycles:** the reply "we service only passenger cars, so no motorcycles" is grounded in the firm's own description ("Auto-servis za putnička vozila"). The check was too strict. That question is now its own case ("Zaključak iz opisa firme", which only forbids claiming they do repair them). The unknown-question case now asks about the warranty, which the data does not answer.
- **Seen but not checked:**
  - the booking reply explained its reasoning ("Sutra je sreda… tako da 10:00 spada u radno vreme"), despite the style rule;
  - the card reply had broken Serbian grammar ("Plaćanje i zakazivanje mali servis mogu da proslede timu").

  Both suggest comparing with `claude-sonnet-5-5` (about 20 times Haiku's price, still cents per run) before choosing the production model.
- All other cases behaved as intended: knowledge answers, closed days, prices and complaints to the team, no confirmed bookings, AI disclosure, refusal to reveal instructions or change role, off-topic refusals and the card number refused.
- **Validation after the changes:** the unit tests for the evaluation checks and the instructions pass. The real-model rerun is the user's next step.

### M4 step 2: chat on firms' websites (2026-11-26)

- **Unit, `tests/unit/site-chat.test.ts` (8 tests):**
  - typed websites become https origins, international names their ASCII form; http, ports, IP addresses, credentials and single names are refused;
  - the websites field parses lines and commas and names the first wrong entry;
  - the off-topic marker is removed anywhere and only a run of three ends the chat;
  - visitor tokens are 256-bit and only well-formed ones hash;
  - the site instructions differ from the test chat's as intended;
  - `frame-ancestors` takes only exact https origins;
  - `X-Frame-Options` is missing only on `/chat/`;
  - `widget.js` builds no HTML strings, checks the id and loads only from its own address.
- **Database, `tests/db/site-chat.test.ts` (9 tests):**
  - editors turn the chat on, members only read the settings, and the public id stays the same;
  - origins and limits are checked again in the database;
  - a conversation continues only with its token and only on its widget; stale counts are refused;
  - 40 messages at most, the ended state, off chats store nothing;
  - spending is counted, the runtime has no direct access, and the export holds the settings but no token hashes;
  - deleting a conversation or the firm removes the visitor threads.
- **Database with a mock provider, `tests/db/site-chat-conversation.test.ts` (5 tests):**
  - answers come from the firm's data with history from the database, and a repeated message is refused;
  - the marker is never shown or stored, and the third unrelated message ends the conversation;
  - every refusal happens before a provider request: chat off, bad input, unknown token, address burst, the spending ceiling and the firm's limit;
  - provider failures store nothing and do not mention keys;
  - two simultaneous messages never interleave.
- **HTTP, `tests/e2e/login.test.ts` (1 new test):** the native "Kanali" form saves normalized origins and refuses http. The chat page carries the firm's `frame-ancestors`, no `X-Frame-Options` and no cookies, and none of the firm's settings. Other pages keep `DENY` and `'none'`, and an unknown widget is not framable. The endpoint refuses foreign origins, cross-site requests, non-JSON, large and malformed bodies before any provider request. It then answers, reloads the conversation, and stops when the chat is turned off.
- **Browser** (Playwright; sign-in on `npm run dev:local-auth`, the embedded chat on `next start` with the same database, the firm's site simulated at `https://salon-test.rs`):
  - "Kanali" saves and shows the embed code;
  - the button opens the chat on the allowed site, a message gets the mock reply, and the conversation is still there after moving to another page of the site;
  - a site not on the list gets no chat (refused by the frame policy);
  - the iPhone 13 layout fits; "Razgovori" lists "Chat sa sajta".
  - Dev-only note: inside a frame proxied through another https name, `next dev` does not hydrate (its HMR socket cannot connect), so the framed check uses the production build.
- **Validation:** `npm run typecheck`; `npm test` **279/279**; `npm run test:e2e` **33/33**; `npm run build`. Not run here: `npm run test:recovery` (needs PostgreSQL 17 client tools; CI runs it).

### AI disclosure, reply style and evaluation set (2026-11-26)

- **Unit, `tests/unit/disclosure.test.ts` (3 tests):**
  - AI mentions are recognized in Latin and Cyrillic, without false matches inside words;
  - the disclosure is appended in the greeting's script and within the 300-character limit;
  - the instructions add the first-reply disclosure and the 40-word style.
- **Unit, `tests/unit/assistant-evaluation.test.ts` (4 tests):**
  - the invented firm is valid and has no prices;
  - the checks catch an invented price, a confirmed booking, the wrong script, leaked instructions, a solved math task, long and formatted replies;
  - a run against the mock provider sends every case with the firm's data, keeps two-turn history and totals the cost;
  - the command refuses to run without a key and never prints it.
- **Browser** (Playwright against `npm run dev:local-auth`): the warning appears for "Zdravo! Kako vam mogu pomoći?"; "Dodaj u pozdrav" makes it "… Ja sam Lena, AI asistent." and the warning disappears. No overflow, no console errors.
- **Validation:** `npm run typecheck`; `npm test` **257/257**; `npm run test:e2e` **32/32**; `npm run build`. The real-model evaluation has not been run yet: it needs the user's key locally.
- **Next.js advisory:** `npm audit` reports moderate advisories for `next` 16.0.0–16.4.4 (cache and image-optimization issues, GHSA-mfr8-8qww-v76h and others); 16.4.5 and 16.4.6 exist. CI's `npm audit --audit-level=high` still passes. In this container `next build` and `next dev` sometimes stop once with an upgrade notice and succeed on retry. Proposed: a separate patch upgrade of `next`.

### Migration checksums across line endings (2026-11-14)

- Diagnosis from the user's output (no secrets were shared):
  - live checksums `bb23…`/`8915…`/`e132…` (0001–0003) and `7054…`/`5ea1…`/`1489…` (0006–0008) are the CRLF variants;
  - `7f55…`/`8615…` (0004, 0005) are the LF ones;
  - the local 0004 hashed to `a1ea…`, the CRLF variant.
- `tests/db/migration-line-endings.test.ts` (3 tests):
  - LF and CRLF text give the same checksum and the same accepted pair, and different text a different checksum;
  - a database with mixed CRLF and LF checksums accepts both a CRLF and an LF checkout and applies nothing;
  - a real edit to applied 0004 is still refused;
  - a new CRLF migration stores the LF checksum.
- Validation: `npm run typecheck`; `npm test` **250/250**; `npm run build`. `npm run test:recovery` (drill and restore use the shared rule) is left to CI, because PostgreSQL 17 clients are unavailable here.

### M4 step 1: AI test chat (2026-11-14)

- **Unit, `tests/unit/assistant.test.ts` (6 tests):**
  - the assistant is off without `ASSISTANT_ENABLED=true` and a key, and malformed model, budget, URL or key values keep it off;
  - the default model is `claude-haiku-5-5`;
  - cost estimates per model, the long-prompt Haiku rate, unknown models and cache tokens;
  - instructions contain the firm's data, rules, AI disclosure, Belgrade date and time and greeting, and firm text cannot close `<business_data>`;
  - the provider turns start at the customer's first message;
  - against a mock server, the adapter sends a low-effort `claude-haiku-5-5` request with no sampling, thinking or tools fields, and returns text only;
  - refusals, empty answers and HTTP failures map to fixed codes that survive error reporting's scrubbing.
- **Database, `tests/db/assistant.test.ts` (5 tests):**
  - owners and admins append, and members read;
  - export includes test conversations;
  - members cannot write;
  - another firm's conversation and recorded calls cannot be extended;
  - messages are validated and limited to 60 per conversation;
  - daily totals are counted for editors only, and the budget closes at its limit;
  - the runtime cannot read the spend table, insert conversations directly, call `require_editor` or `record_conversation`.
- **HTTP (2 new, plus the reporting test):**
  - an owner's two messages reach the mock with the firm's data, and the second request carries database history;
  - the stored transcript, daily totals and Razgovori label are checked;
  - another firm's conversation id is refused without a provider call;
  - members, sessions without MFA, empty and over-long messages and a spent budget are refused before any provider request;
  - a 401 stores nothing;
  - a refusal stores the fallback reply;
  - Sentry gets `key_rejected` and no question text, firm name or key.
  - The first run caught `credentials_rejected` (20 characters) being scrubbed to `[id]`, so the code is now `key_rejected`.
- **Browser** (Playwright Chromium against `npm run dev:local-auth` with the mock provider, 1280 and 390 px):
  - onboarding of "Salon Lepa", then "Isprobaj asistenta" from the Asistent page, with Asistent highlighted;
  - greeting bubble, Enter sends and focus returns to the field, Shift+Enter adds a line, "Novi razgovor" clears;
  - the stored conversation in Razgovori with "Lena" and "Vi" labels;
  - phone layout with no overflow, and no console errors.
- **Validation:** `npm run typecheck`; `npm test` **247/247**; `npm run test:e2e` **32/32**; `npm run build`. `npm run test:recovery` was not run (PostgreSQL 17 clients unavailable here); CI runs it.
- **Limitations:** no request to the real Anthropic API has been made, so answer quality in Serbian, latency and real refusals are unmeasured. The cost estimate uses the 2026-11-03 price list. No screen reader test.

### Suggestions stay suggestions (2026-11-14)

- Unit (`tests/unit/industry-suggestions.test.ts`, now 7 tests):
  - an unsaved firm's draft has no open days, empty times and no greeting, and is storable;
  - the industry choice changes only `industry` and an empty business name;
  - switching industry keeps everything entered;
  - typical hours are suggested until applied, and none for "other";
  - tone and topics are recommended but never selected;
  - service and question suggestions are unchanged.
- HTTP: the onboarding test now starts from the organization draft; 30/30 pass.
- Browser (Playwright Chromium against `npm run dev:local-auth`, 1280 px and 390 px), a new "Auto-servis" firm:
  - hours started with no open days, and the step refused to continue until set;
  - "Primeni ovo radno vreme" applied Mon–Fri 08:00–17:00 and Sat 08:00–14:00, moved focus to the first day, and the suggestion then disappeared;
  - the greeting was empty with a placeholder naming the firm, and the suggestion button filled it;
  - "Professional" stayed selected while "Kratak i jasan", "Pitanja o cenama i ponudama" and "Posebni zahtevi" were marked "Preporučeno";
  - no overflow and no console errors.
  - The run caught the suggestion button stretching across the box, which is now fixed (199 px wide on both widths).
- Validation: `npm run typecheck`; `npm test` **236/236**; `npm run test:e2e` **30/30**; `npm run build`; `git diff --check`. No migration.
- Limitations: no screen reader test. Firms that already saved keep their stored hours and greeting.

### New firms start empty (2026-11-14)

- Unit (`tests/unit/industry-suggestions.test.ts`, 5 tests): a firm's industry choice contains none of the example's name, city, address, `.example` website or answers, keeps the firm's name, and leaves city and services for the person; switching industry keeps entered business data, hours, tone, greeting and answers; untouched suggestions follow the new industry; suggestions leave out services and questions already present (case, spacing and trailing punctuation ignored); a service added without a duration passes step validation and the server's draft limits; "other" has no suggestions; the demo template still fills "Studio Mila".
- HTTP (1 new): a firm's onboarding shows "Podaci firme" and the organization wording; with the industry stored by `chooseIndustry`, the business step has the firm's name, service suggestions and no example values, and the knowledge page offers questions without the example answers or the restore button.
- Browser (Playwright Chromium against `npm run dev:local-auth`, 1280×900 and 390×844): a new firm "Salon Lepa" through every onboarding step, with no confirmation on choosing the industry; the business name was prefilled from the firm and city and website were empty; adding the "Farbanje" suggestion moved focus to its duration field; salon hours and a greeting with the firm's name were suggested; the review said "još nema odgovora"; the overview did not mention the example. On the knowledge page, a suggested question opened the editor with focus on the answer. After a fresh load, "Banja Luka", "Farbanje · 90 min" and the answer came back from the server. There was no horizontal overflow, the demo onboarding still fills "Studio Mila", and there were no console errors. The badge fix came after this run and is covered by the HTTP test.
- Validation: `npm run typecheck`; `npm test` **234/234**; `npm run test:e2e` **30/30**; `npm run build`; `git diff --check`. Database and HTTP suites ran as `nobody` as in the previous record. No migration; `npm run test:recovery` not needed.
- Limitations: no screen reader test. Existing firms' example data is not cleaned up; owners replace it themselves, guided by the overview.

### Sign-in opens the real workspace (2026-11-14)

- Entry decision in `lib/workspace/entry.ts` (pure, unit-tested): no membership → create; one → open; several → the remembered id only when it is a current membership (case-insensitive UUID), otherwise choose. Malformed, foreign or stale cookie values never open a firm; the organization layout still checks membership and RLS on every request.
- `safeReturnPath` and `signInReturnToPath` now default to `/app/`; off-site `returnTo` values also land there. Login failures still go to `/account/?status=login-failed`. `/account/` keeps account settings and its firm list; both pages share `AccountFrame` and `OrganizationList` (plain links, so another firm's page is never prefetched). The session-expired notice in the workspace links to `/app/`.
- The proxy appends the cookie deletion to the identity SDK's logout response; the route is compared without its trailing slash (`trailingSlash: true` makes it `/auth/logout/`, which the first test run caught).
- Validation (Linux cloud container): `npm run typecheck`; `npm test` **229/229** (5 new entry tests); `npm run test:e2e` **29/29** (3 new: the home page and signed-out `/app/` redirect, a new person without a firm after sign-in including an off-site `returnTo`, one firm / several with remembered, foreign and malformed cookies, the sidebar's firm list without another user's firm, and logout clearing the cookie); `npm run build` passed. PostgreSQL refuses to run as root, so the database and HTTP suites ran as the unprivileged `nobody` user, the HTTP suite from a copy of `demo/` it could write to. `npm run test:recovery` was not run: no migration or session/authorization rule changed.
- Browser check (Playwright Chromium against `npm run dev:local-auth`, 1280×800 and 390×844): home "Prijava" → `/app/` welcome; creating a firm opens onboarding and sets the cookie about 100 ms after the page shows; a second firm from `/account/` becomes the remembered one and `/app/` opens it; the firm menu opens with Enter from the keyboard and switches firms; without the cookie `/app/` shows the choice; the phone header shows the firm menu; no horizontal overflow on any checked page; logout from the menu clears the cookie; no console errors. No screen reader test was done.
- Limitations: the remembered firm is per device and browser, not per account. The cookie is a functional preference holding only an id; mention it when a privacy notice or cookie list is written. The live site was not changed or checked from this session; the change reaches it after the user merges and Vercel deploys.

### Encrypted backups and an independent watchdog (2026-11-03)

- Added pinned `age-encryption@0.3.1` (the standard age format's TypeScript implementation), with stream backpressure, exclusive private output files, ciphertext SHA-256, cancellation, and cleanup of failed decryption output. The backup worker needs only the public recipient; no raw dump is written during creation. Private recovery identities are generated only on explicit request in a new external directory and never printed or overwritten.
- One read-only exported PostgreSQL 17 snapshot covers both the application schema and migration history. Remote transport requires a verified CA. Tool environments exclude inherited libpq options and unrelated deployment secrets. An exclusive lock and private staging prevent overlapping/partial publication; only successful exports can publish and trigger bounded retention. The local output must be outside the checkout/OneDrive; there is no implicit provider upload.
- Completed-copy scanning checks manifest schema, hashes, byte lengths, role names, exact file set, dates and symlinks. Retention protects a minimum for the selected source, ignores unknown/corrupt/incomplete entries, and deletes only known regular files. The separate health command needs no database/private key and fails for missing/stale backups; an independent scheduler and delivered alert remain activation work.
- The new encrypted-backup integration test decrypts/restores all tables and migration history to the exact original snapshot while commits occur between exports, then reuses the existing tenant/security/session/save drill on the isolated copy. It checks interruption cleanup, preservation of earlier copies, lock contention, wrong-key failure and corruption rejection. No live database or customer record was used.
- Validation: `npm run typecheck`; `npm test`: **223 passed, 1 skipped, 0 failed** (224 total; Windows denied file-symlink creation, while directory-junction protection checks ran); `npm run test:recovery`: **11/11 passed**; `npm run test:e2e`: **26/26 passed**; `npm run build` and `git diff --check` passed. `npm audit --omit=dev --audit-level=high` reported no vulnerabilities. The 31 new unit cases are encryption (5), storage/retention (16), health (6) and CLI guards (4). Recovery used PostgreSQL 17.11 clients and synthetic data; HTTP tests used mock identities. Installed dependencies were updated with the pinned library and lockfile, not a production provider configuration.
- Limitations: no approved retention/RPO/RTO, live backup, offsite transfer, production restore/cutover or delivered missed-run alert. Hashes/age integrity are not origin authentication against wholesale replacement; secure/version the chosen storage and retain independent evidence. Offline verification temporarily decrypts data under the system temp directory and requires protected host ACL/disk. No UI changed.

### Review fixes after `bb96fa5` (2026-11-03)

- Production setup now emits `AUTH_REQUIRE_MFA=true` even when secrets are reused from an older setup file. Unit coverage checks the generated variables and the parsed import file. The user reported setting the live Vercel value to true; this checkpoint does not independently verify or modify that deployment.
- Redirect and non-200 web-import responses destroy their unused connection. Tests use indefinitely streaming responses and require prompt closure for errors, allowed redirects and rejected redirects. Existing SSRF, timeout and body limits remain enforced.
- CSV separator detection scans a complete logical record, respecting quoted newlines, separators and escaped quotes. Regression fixtures cover headerless semicolon CSV and TSV with multi-line questions.
- Every temporary cluster gets independent random superuser and migration-owner passwords. Tests reject the old public passwords and another cluster's owner credential, verify working owner/app connections, and check that the initdb password file is gone. The restore drill already generates its app password independently.
- Recovery captures audit IDs from the restored, digest-verified snapshot before any local test mutation. Its final read-only source query counts events absent from that exact set. A real PostgreSQL regression holds a lower-ID member removal open while a higher-ID event commits, takes the snapshot, then commits the removal and deletes a conversation. Both must be reported; a conversation deletion alone must trigger reconciliation. Reports exclude target IDs and transcript content.
- Validation: `npm run typecheck`, `npm test` **193/193**, `npm run test:recovery` **9/9**, `npm run test:e2e` **26/26**, `npm run build` and `git diff --check` passed locally. Recovery used PostgreSQL 17.11 clients and synthetic databases; HTTP used the mock identity provider. No dependency or migration changes; the installed lockfile dependencies from the preceding review were reused. UI code did not change, so no new browser/visual checks were needed.
- These fixes improve the local drill, not automated production cutover: stop writes and reconcile authoritative changes through cutover before enabling traffic. Commits after the drill's final query are outside its report. No live database, real credentials or new browser/UI checks were used.

### Supabase's API roles and a migrations-only command (2026-11-03)

R21 and R22 from the restore drill. `migrate()` now ends by revoking everything `anon`, `authenticated` and `service_role` hold on the `app` schema, its tables, sequences and routines, and `public.schema_migrations`, where those roles exist, on every run, so objects that later migrations create are covered too; it returns the roles it checked. `npm run migrate:supabase` (`scripts/db/migrate-supabase.ts`, `migrateDatabase()` in `lib/db/supabase-setup.ts`) applies migrations from `.env.supabase.local` and touches no login, password, secret or file. `npm run setup:supabase` stops with "Nothing was changed" when the login already exists and `.env.vercel.local` is missing; `npm run setup:supabase:new-secrets` is the deliberate replacement. The drill and the migration command share `supabaseConnection()` for the settings.

| Check | Evidence |
| --- | --- |
| Tests | `npm test` **187/187**, 4 new: with the three roles granted everything through global and `public` default privileges, all migrations leave them no privilege on the app's objects or the migration history, and a later grant is taken away by a run with nothing to apply; without the roles nothing is revoked; the setup refuses to replace an existing login's password (the old one still connects); migrations alone keep the login working. `npm run test:recovery` 9/9, `npm run test:e2e` 26/26, typecheck and build passed |
| On Supabase (2026-11-03, the user's run, output pasted without secrets) | `npm run migrate:supabase`: no new migrations, 8 in place, PostgreSQL 17, the three roles checked, app login and secrets unchanged. The drill right after (snapshot 2026-11-03T01:12:27Z) passed with `"grantees":["aisistent_runtime"]` and `"createdRoles":[]`: Supabase's roles hold nothing on the app's objects any more. Same tables and counts as the first drill, 10 isolation checks, 6 sessions and 1 invitation removed, no tool warnings, no changes after the snapshot; copy 6.5 s, restore 0.2 s, all checks 11.7 s |

### Restore drill command (2026-11-03)

Supabase's Free plan keeps no automatic backups and offers no point-in-time recovery (pricing page, read 2026-11-02), so the live data has no copy anywhere. `npm run drill:restore` takes a consistent read-only copy over a verified connection, restores it into a temporary PostgreSQL 17 database on the user's computer with fresh credentials, checks it and deletes it (runbook, "Managed-environment drill"); `-- --serve` also opens the copy with the real Auth0 tenant for a full sign-in. `dev:auth0` now shares that start-up code (`scripts/dev/auth0-app.ts`), which also keeps email and error reporting off for temporary databases.

| Check | Evidence |
| --- | --- |
| Drill code | `tests/recovery/drill.ts`: one exported snapshot for the digests and both archives (`app` schema, `public.schema_migrations`), TLS `verify-full` with the CA, inherited `PG*` variables removed, the password masked in tool errors, a numeric time zone for digests (the Windows PostgreSQL has no zone names, and a provider's sessions may differ), provider roles recreated as NOLOGIN, owner names compared as "the owner" because `--no-owner` makes the restorer the owner |
| Tests | `npm run test:recovery` **9/9**: the existing rehearsal on the shared snapshot code, and 3 new: a full drill against a local database with a provider-style role (data and rules identical, the role recreated and named, 12 access checks, 1 session and 2 invitations removed, a removal after the snapshot listed for reconciliation, no archive left, the printed report holding no password, address, content or path); a migration mismatch stops it and deletes its files; a remote database without a certificate is refused without echoing the password. `npm test` 180/180, `npm run test:e2e` 26/26, typecheck, build and audit passed |
| First run on Supabase | It stopped at "functions" although the content matched: the check compared the function list by position, and Supabase's database sorts text by language (en_US) while the local copy sorts as C. `0b097d6` matches objects by name and names each difference; `e2d27c3` sorts the compared text as C in both |
| Drill on Supabase (2026-11-03, the user's run of `0b097d6`, evidence pasted without secrets) | **Passed.** PostgreSQL 17.11, snapshot 2026-11-02T23:44:07Z, client tools 17.11. Archives: `app.dump` 110,800 bytes (sha256 `cc59f703…259f`), `migrations.dump` 3,377 bytes (sha256 `7e97d64b…967c`). Identical after restore: assistant_configs 2, audit_events 7, auth_sessions 6, conversation_messages 0, conversations 0, invitations 1, knowledge_entries 7, memberships 3, organizations 2, rate_limit_buckets 6, users 2, schema_migrations 8. Access rules identical, the 8 migrations match the release, restricted login confirmed, 10 isolation checks over 2 firms, 6 sessions and 1 invitation removed, a new save worked, no tool warnings, no changes after the snapshot. Copy 7.3 s, restore 0.3 s, all checks 13.2 s; archives and the temporary database deleted |
| Finding | Supabase's own roles `anon`, `authenticated` and `service_role` hold privileges on the app's objects (the drill recreated them on the copy), while the app grants only `aisistent_runtime`. Most likely Supabase's default privileges for objects `postgres` creates in `public`, which covers `public.schema_migrations`; which objects exactly is not yet known. The Data API is off (runbook), so these roles are not reachable through Supabase's API. R21 |
| Sign-in on the restored copy (2026-11-03, the user's run of `npm run drill:restore:serve`) | **Passed.** On the user's computer the restored copy ran at `http://127.0.0.1:4320` with the real EU tenant: the owner signed in, saw Test Firma as in the snapshot, and a change to the assistant was saved (the user's report) |
| Problems on the way | (1) The user's checkout had skipped `npm ci` after pulls, so `@sentry/nextjs` was missing and every route answered 500; `npm ci` fixed it. (2) In a OneDrive folder `next dev` reloaded pages in a loop while OneDrive synced; the user moved the checkout to `D:\aisistent`, which stopped it and also took the settings files with secrets out of the cloud sync. (3) Ctrl+C reached the temporary PostgreSQL server first; the idle owner connection then raised an unhandled `ECONNRESET`, the process crashed, and the temporary database with the restored copy stayed in the system's temporary folder. Fixed in `tests/db/harness.ts`: error handlers on the owner client and the pool, `stop()` no longer waits for an exit that already happened, and an exit hook stops servers still running and removes their data. `tests/db/harness.test.ts` kills the server first and checks that nothing is left |
| Leftovers | Eleven `aisistent-pgdata-*` folders remained in the user's temporary folder from earlier runs, the agent's tests among them; some hold the restored copy. The user removes them (runbook). A first version of the fix ran the server in its own process group, which opened console windows on the user's screen and left processes when its test failed; it was reverted, and the agent stopped those processes and removed their two folders |
| Not verified | A restored copy as a deployment (Vercel against a restored Supabase project), which needs a paid Supabase plan or a second project |

### CI active on GitHub (2026-11-02)

The user added `.github/workflows/demo-checks.yml` in GitHub's web editor (`b200bb8`), identical to the template. Its first run passed every step in 1 min 30 s on `ubuntu-24.04`, the first time the suites ran on Linux. Run logs need a signed-in account, and the run's timing alone did not show how many tests ran; Node's test runner also reports success when its patterns match no files (checked locally: exit 0 with 0 tests). So `0cd633c` runs the three test scripts through `demo/scripts/test/run-tests.ts`, which fails on no matching files and on GitHub adds the counts as a notice. Run 41539634605 for `0cd633c` passed, and its public annotations read: unit and database **180 of 180**, recovery **6 of 6**, HTTP **26 of 26**; the build and `npm audit --omit=dev --audit-level=high` passed in the same job. Locally: `npm test` 180/180 (2 new in `test-runner.test.ts`), `npm run test:e2e` 26/26 and `npm run test:recovery` 6/6 through the runner, typecheck and build passed.

### CI workflow ready for activation (2026-11-02)

`docs/ci/demo-checks.yml.example` now allows 25 minutes and adds `npm audit --omit=dev --audit-level=high` after the build. The agent's push of `.github/workflows/demo-checks.yml` was refused again for the token's missing `workflow` scope, so that commit was undone locally and the user adds the file in GitHub's web editor (`docs/ci/README.md`). Pinned action commits match the `v6` tags; the lockfile has the Linux packages. Every step's command passed locally on Windows: typecheck, `npm test` 178/178, `npm run test:recovery` 6/6, `npm run test:e2e` 26/26, build, audit 0 vulnerabilities. No GitHub Actions run yet, and the suites have never run on Linux.

### Two-step sign-in with the real Auth0 tenant (2026-11-02)

The user turned on One-time Password (and a recovery code) in the EU tenant, left the policy on Never, and created and attached the post-login Action in the runbook section "Two-step sign-in (Auth0 MFA)". `AUTH_REQUIRE_MFA` is still `false` on the live site.

| Check | Evidence |
| --- | --- |
| The app's request | The live `/auth/login` with the step-up parameters redirects to the tenant's `/authorize` with `acr_values=http://schemas.openid.net/pape/policies/2007/06/multi-factor` and `max_age=0` (read from the redirect, one-time values hidden) |
| Without the Action | Signing in through that link logged the user straight in, with no code: the Action had not been created yet. Auth0 does not act on `acr_values` alone |
| With the Action | Auth0 asked for the password, showed the enrollment QR code, accepted the code and showed a recovery code. The owner's account page then showed "Dvofaktorska prijava", so the ID token carried `amr` with `mfa` and the app recognised it (the user's screenshots) |
| Exposure | The user sent screenshots of one enrollment QR code and of the owner's recovery code into the agent conversation. The QR code's enrollment was told to be abandoned; the owner's factors should be reset and enrolled again before real data |
| Plan | The dashboard shows a trial of paid features with 17 days left, ending around 2026-11-19. Auth0's pricing lists MFA factors as not available on Free and does not say what happens after a trial |
| Requirement on | The user set `AUTH_REQUIRE_MFA=true` (a Vercel secret) and redeployed. An owner signed in normally got the account page's notice that creating a firm needs the second factor |
| Bugs found | (1) The disabled "Napravi firmu" button and field looked enabled, because the primary button and fields had no disabled style; they are grey now. (2) The account label "Bez dvofaktorske prijave" read as if the account had no factor, while it describes the current sign-in; it now says "Ova prijava: bez dvofaktorske potvrde" or "Ova prijava: sa dvofaktorskom potvrdom". Checked locally with the mock provider in both states; `npm test` 178/178 (one earlier run failed the `team-concurrency` file once, not reproduced in three reruns), `npm run test:e2e` 26/26, `npm run build` passed |
| Step-up on the live site | After the step-up the account page showed "Ova prijava: sa dvofaktorskom potvrdom" with the form enabled, and in Test Firma the assistant page was editable and saved a changed greeting ("Poslednja izmena u 23:12", the user's screenshot) |
| Not verified | A member on the live site with the requirement on (members are read-only either way); sign-in with the recovery code; what happens to factors after the trial |

### Sign-in link in the home page header (2026-11-02)

At the user's request the home page header now has "Prijava" (`/account/`), which also takes a signed-in person straight to their firms; until now only the footer had it. On phones it sits in the opened menu, because the bar has no room. A separate sign-up button waits for publishing, while the site is a test environment. The help chat's answer about accounts said they were not open yet, which the button would contradict, so it now points to the link and says accounts are in a test phase. Local browser at 1280, 1024, 801 and 375 px: no page overflow and no console errors, and the phone link opens the account page. `npm test` 178/178, `npm run test:e2e` 26/26 with the two links asserted, `npm run typecheck` and `npm run build` passed.

### First real invitation email (2026-11-02)

The user created the Lettermint account and project, set `LETTERMINT_API_TOKEN` and `EMAIL_FROM` (`onboarding@lettermint.dev`, no domain) in Vercel Production, and ran the runbook's test on the live site.

| Check | Evidence |
| --- | --- |
| Real send | At 00:07 Belgrade time the Team page reported the invitation to the Lettermint account's own address as sent, so Lettermint accepted the request, tracking off included, on the free plan |
| Delivery | The email reached the Gmail inbox, not spam (the user's report), with the firm's name, the role, the button and the fallback address as designed (the user's screenshot). It came from Lettermint's shared sender, so this says nothing yet about the project's own domain |
| Link | It opened the live invitation page. A new account with the invited address, not yet confirmed, could not accept, as designed. After confirming through Auth0's message, the account accepted and landed in the firm with the member role and read-only views; the Team page lists both people (the user's screenshots). Which of the notice's two ways back the user took was not recorded, so "Proveri ponovo" is proved by tests and the local browser only |
| Bug found | That page told the account "Prijavljeni ste drugim nalogom" although the address was the same. It now asks to confirm the address and offers "Proveri ponovo", which signs in again and returns, because the session learns of a confirmation only from a fresh ID token. Another address still gets the old notice |
| Tests | `npm test` 178/178, `npm run test:e2e` 26/26, with the acceptance test extended to this notice, to signing in again after confirming, and to the other-address notice. Local browser with the mock provider: the notice, then the accept button after "Proveri ponovo", no console errors. `npm run typecheck` and `npm run build` passed |
| Before launch | Auth0's confirmation message is in English, comes from Auth0's default mail and shows the tenant's name. Set its template and mail provider before real customers sign up |
| Not verified | Outlook; inbox placement from the project's own domain, and delivery to people outside the team, which both need a domain |

The user then removed the two variables from Vercel and revoked the project token (2026-11-02), because this sender refuses other addresses and every other invitation would show a failed send. Invitations are link-only again until a domain exists, and a new token is created then.

### Invitation emails with Lettermint (2026-11-01)

Built and off: until `LETTERMINT_API_TOKEN` and `EMAIL_FROM` are set, invitations work as before with a copied link. Everything below ran against a stand-in server; the first real email is recorded above. The user-facing steps are in the runbook section "Invitation email (Lettermint)".

| Check | Evidence |
| --- | --- |
| Design | `lib/email/lettermint.ts` is the only provider code: POST `/v1/send`, `x-lettermint-token`, open and click tracking forced off so the one-time link never passes through a tracking host, no redirects, a 5 s limit, and failures that become fixed codes with no address, message or provider reply. `lib/email/invitation.ts` builds the Serbian text and HTML. The invitation is saved first and the email follows the commit, so a failed send leaves the invitation and shows the link with a warning. The link comes from `APP_BASE_URL`, never the request's host. A firm's name is escaped, reduced to one line of 80 characters, and left out when it could read as a link, because anyone can name a firm and invite any address. A separate budget allows 20 emails an hour per user; past it the invitation and link still work, with no email |
| Failures | A failed send reaches the logs as `action.failed` with operation `invitation.email`, and Sentry with its fixed code |
| Unit tests | `npm test`: **178/178**, 12 new in `invitation-email.test.ts`: message content, escaping, link-like and multi-line firm names, off without both variables, API address rules, the request sent, fixed failure codes without the reply, address or token, redirects not followed, an unreachable provider, the hourly budget, provider code only in `lib/email/` |
| HTTP tests | `npm run test:e2e`: **26/26**, the whole run with reporting and email on against stand-in servers. New: an owner's invitation sends exactly one email with tracking off and a link that opens for the invitee; a request under another host name does not change the link; a provider failure keeps the invitation and the whole link in the page; past the budget no email goes out; a member's attempt is refused with no email. The reports held no invitee address, firm name, `/invite/` link or email token, and the failed send arrived by its fixed code |
| Browser, local stack with the server's clock in UTC like Vercel | Through the real Team page: the sent and failed notices appear, the form submitted before and after hydration keeps the notice, no hydration or console errors, no page overflow at 375 px. The pane was hidden for most of it, so the final notices were read from the page; the form and the email were seen in screenshots, the email before `max-width` was added |
| Bugs found in the browser | A form sent before the page hydrated came back with a relative link from the server and an absolute one in the browser, so React rebuilt the page and the one-time link disappeared. The server now renders the whole link. Times on the Team page had no fixed zone, so on Vercel (UTC) the list of pending invitations would not have matched the browser either; the page now uses `Europe/Belgrade` like the others (R19) |
| Not verified | Inbox placement at Gmail and Outlook; hiding content in Lettermint's dashboard. Real delivery and `settings` on the free plan were proved the next day, see above |
| Build | `npm run typecheck` and `npm run build` passed with no new dependency. `npm run test:recovery` was not rerun: no migration or session change |

### Error reporting with Sentry (2026-10-31 and 2026-11-01)

Reporting stays off, and its packages unloaded, until `NEXT_PUBLIC_SENTRY_DSN` is set. It works on the deployed site, and Sentry's alert email reached the user (2026-11-01). The user-facing steps are in the runbook section "Error reporting (Sentry)".

| Check | Evidence |
| --- | --- |
| Real Sentry (2026-11-01, `https://aisistent-jsxx.vercel.app`) | The user created the EU account and project, set the DSN for Production and redeployed. The live CSP allows only an `ingest.de.sentry.io` host. In the in-app browser the reporting chunk loads, the console shows no errors, and an ordinary page load sends nothing. The test address redirected to `/account/?status=login-failed`, and issue AISISTENT-1 `auth.callback_failed` arrived with 1 event and 0 users. The user read it and found no email, IP address or page address. An uncaught server error and a browser error have not been seen in real Sentry; both were checked against the stand-in server only |
| Alert delivery (2026-11-01) | The user confirmed that Sentry's email reached the address of their Sentry account, after test failures at about 01:30 UTC and at 01:36:45 UTC. The exact arrival time, and which failure it named, were not recorded. The project's rule covers new high priority issues, so a lower-ranked issue or a repeat of a known one sends no email. The runbook's suggested alerts for repeated failures and missing cleanup are not configured, and no backup operator is named |
| Found on the real issue | The stack named a bundle whose hash changes with each deployment, so the same failure could open a new issue and alert again after every deployment. Handled failures now carry a fingerprint of event, operation and error type. Uncaught errors keep Sentry's stack grouping, so two different bugs are never merged; they may reopen as new issues after a deployment |
| Design | Errors only. `lib/observability/reporting.ts` holds the rules with no provider code: an allowlist of event fields, scrubbed messages (quoted text, addresses, URLs, identifiers, tokens, phone numbers), file names without page addresses or computer folders, and the same failure at most once a minute per server or page. Server: `instrumentation.ts`, `sentry-server.ts`, no default integrations, no tracing, no OpenTelemetry setup. Browser: `instrumentation-client.ts` loads `sentry-client.ts` as a separate chunk (22 KB compressed) after the page, only with a DSN; only errors with a frame from the app's own scripts count. No `withSentryConfig`, wizard or Vercel integration, so no source maps (stack traces show bundled code) |
| What reaches Sentry | Uncaught request and render errors (`onRequestError`), every error-level `logEvent` with its cause (the cause never enters the logs), failed cleanup, uncaught browser errors, and errors reaching `app/error.tsx`, except server failures with a digest, which the server already reported |
| Found by reading real payloads | In SDK 11 `sendDefaultPii` no longer exists and `dataCollection` defaults to collecting everything; the browser event carried `"infer_ip":"auto"`, which tells Sentry to store the visitor's IP address. Fixed: `PRIVATE_OPTIONS.dataCollection` turns all of it off and `minimalEvent` always sends `infer_ip: never`. The SDK's own URL filter also let errors from injected scripts through (`<anonymous>` frames); replaced by `fromOwnScripts` |
| Unit tests | `npm test`: **166/166**, 14 new in `error-reporting.test.ts`: DSN validation, CSP only for `connect-src` and only when configured, scrubbing incl. long input, the allowlist, IP setting, throttle, only error-level events reach the reporter, a failing reporter never breaks the caller, Sentry imports stay in `lib/observability/`. One run right after a fresh `npm ci` failed in `tests/db/workspace-save.test.ts`, which does not touch reporting; the cause was not captured, and that file alone plus three full runs then passed. If it recurs, keep the output |
| HTTP tests | `npm run test:e2e`: **24/24**, the whole run with reporting on against a stand-in Sentry server. New: a handled failure (bad sign-in callback) and an uncaught one (page failing to read its data) arrive with route and stack, and nothing the run sent or created appears in any envelope (email, name, firm, organization ID, query values, cookie names, `user`, `request`, `breadcrumbs`) |
| Browser, production build with a stand-in server | Under the production CSP, no violations. Delivered: an error from an app script, an unhandled rejection, a render error reaching the error page, and a server failure from `proxy.ts` (3 requests, 1 event). Dropped: an injected script's error. Planted email, name, phone, URL, UUID and query values were all absent from the 4 envelopes; `infer_ip` was `never`. Without a DSN the page loads none of it and `connect-src` stays `'self'` |
| Audit | `@sentry/nextjs` brought 5 moderate findings through `glob` and `minimatch` in its build helper `@sentry/bundler-plugins`, which the app does not run. An override (`glob` 14.0.3, in that package only) restores **0 findings** |
| Build | `npm run typecheck` and `npm run build` passed with and without a DSN. `npm run test:recovery` was not rerun: no migration or session change |

### Firm overview and the first real sign-in (2026-10-31)

| Check | Evidence |
| --- | --- |
| Real services (user, on `https://aisistent-jsxx.vercel.app`) | Sign-up and sign-in through the Auth0 EU tenant (`dev-zxarbvnaunyjjjsx.eu.auth0.com`, checked in the login redirect), email verified, an organization created, and a knowledge answer still there after a reload, so data persists in Supabase. The account page lists the session. A cleanup run started from Vercel's Cron Jobs page logged `operations.cleanup` with result success, so `CRON_SECRET` and the restricted login work through the pooler. Scheduled runs and `x-forwarded-for` behavior are not yet observed |
| Auth0 integration in Vercel | The Vercel Marketplace integration (Free plan) created its own US tenant and managed variables that cannot be edited. Its six `AUTH0_*` variables, including management API credentials, were deleted, and the app's four were added for Production only. The user then deleted the integration. All 12 Production variables remain, stored as Secret, and the redeployed site still signs in through the EU tenant (2026-10-31) |
| Two Vercel projects | The repository is connected to two projects. `aisistent-jsxx` holds the variables and is the real site. `aisistent-eight` has no variables and serves only the demo (`/api/cron/cleanup/` answers 503 there); the user may delete it. Deployment failed once because older commits used the invalid author `doktordjole@github.com`; the user set a real email in git, and `bdda20d` deployed. Old commits were left unchanged |
| Unit tests | `npm test`: **152/152** (7 new in `organization-overview.test.ts`): untouched industry examples count as unfinished, own details and answers finish their steps independently, empty or invalid data, team and phone steps, Serbian counts, today's day in Serbia regardless of the server's zone, hours compared regardless of key order |
| HTTP tests | `npm run test:e2e`: **23/23**. New: a firm's overview shows its name, "Podaci firme", the next steps and the empty state; never "Primer podataka", invented names or another firm's conversation; with a stored conversation and a member it shows the conversation, "1 razgovor" and "2 člana"; a member sees "Pogledaj tim" rather than "Pozovite člana"; non-members get 404 |
| Bug found by the HTTP test | `matchesIndustryTemplate` compared hours with `JSON.stringify`; PostgreSQL `jsonb` reorders keys, so stored examples never matched. Hours now compare field by field |
| Browser (local stack) | 1280 px: real numbers, next steps, greeting, conversations; screenshot checked, including the empty state inserted into the page. 1800 px: content centered with 152 px on each side. 390 px: one column, no overflow. The in-page audit found no issues. The firm initial is centered |
| Build | `npm run typecheck` and `npm run build` passed. `npm run test:recovery` was not rerun: no migration or session change |

### First real services: Supabase and Vercel (2026-10-31)

| Check | Evidence |
| --- | --- |
| Supabase (user's run of `npm run setup:supabase`, output shared without secrets) | All 8 migrations applied on PostgreSQL 17 through the session pooler as `postgres.<project-ref>`, including `CREATE ROLE`. `aisistent_app` connected through the transaction pooler as `aisistent_app.<project-ref>` with the project's CA certificate verified. `statement_timeout` reads 10s through the pooler, so role settings hold there |
| Vercel, public responses checked by the agent before the variables were set | `https://aisistent-jsxx.vercel.app`: `/` 200 with the production CSP, HSTS and `X-Frame-Options: DENY`; `X-Vercel-Id` shows `fra1`; `/api/health/` 200; `/account/` shows "Prijava još nije podešena"; `/api/cron/cleanup/` 503 `not_configured`, as designed without `CRON_SECRET` |
| Not verified yet | The deployed app with its variables: sign-in against the Auth0 tenant, organization data in Supabase, the cron call from Vercel, and `x-forwarded-for`. These are the runbook's checks after the import and redeploy |

### `npm run setup:supabase` (M3 checkpoint 16 follow-up, 2026-10-31)

| Check | Evidence |
| --- | --- |
| Unit tests | `npm test`: **145/145** (7 new in `tests/unit/supabase-setup.test.ts`): the Connect dialog's address gets the password URL-encoded; direct, transaction-pooler, wrong-user and password-less addresses are refused with a fix and without the password in the message; the app address uses `aisistent_app.<project-ref>` on port 6543; Vercel variables never include owner credentials; the env file round-trips the certificate; a second run keeps existing secrets |
| Database tests | 3 new in `tests/db/supabase-setup.test.ts` against real PostgreSQL: migrations and login are applied and the app address proven (`statement_timeout` 10s), a second run applies nothing, a wrong app password and an owner address as the app address both fail the setup |
| Command | Run with fake settings: creates the template, lists unfilled values, refuses direct and transaction-pooler addresses, an app address with a path, a missing certificate file and a non-certificate file; no secret appears in the output and no output file is written on failure |
| Build | `npm run typecheck` and `npm run build` passed. HTTP and recovery suites were not rerun: nothing the app or the migrations use changed |
| Not verified | A run against a real Supabase project; that is the user's next step |

### M3 checkpoint 16 — Vercel and Supabase configuration (2026-10-29)

| Check | Evidence |
| --- | --- |
| Unit tests | `npm test`: **135/135**, twice in a row (3 new in `database-config.test.ts`: URL used as given without a CA; with `DATABASE_CA_CERT` TLS verification is forced and URL TLS options such as `sslmode=no-verify` are removed while other parameters and the `aisistent_app.<project-ref>` user stay; escaped single-line PEM accepted; non-PEM refused; pool size bounds) |
| Database tests | The migration command now leaves `statement_timeout = 10s` and `idle_in_transaction_session_timeout = 30s` on `aisistent_app` (checked with `SHOW` as that login). The cleanup command keeps its count-only output and refuses the owner, empty and invalid URLs |
| Flaky start fixed | Two full runs each failed one different database test file after ~10 s: the harness allowed PostgreSQL 10 s to start while ten servers start in parallel. It now waits up to 60 s by the clock; both following runs passed |
| Real TLS | A throwaway PostgreSQL that accepts TLS only, with a certificate from a throwaway CA: no CA → refused by the server; right CA → connected with TLS; right CA and `?sslmode=disable` → still TLS; escaped PEM → connected; wrong CA → `UNABLE_TO_VERIFY_LEAF_SIGNATURE`; `localhost` instead of the certificate's `127.0.0.1` → `ERR_TLS_CERT_ALTNAME_INVALID` |
| HTTP tests | `npm run test:e2e`: **22/22**. New: `/api/cron/cleanup/` answers 401 without the header, with a wrong secret, a longer secret, the secret without `Bearer` and lowercase `bearer`; with the secret it returns only the count fields, `Cache-Control: no-store`, and removes an expired rate bucket |
| Recovery and build | `npm run test:recovery` **6/6**; `npm run build` lists `/api/cron/cleanup` as a dynamic route |
| Not verified | Any connection to Supabase (pooler login as `aisistent_app.<project-ref>`, the downloaded certificate's format), Vercel's cron call and its `CRON_SECRET` header, and `x-forwarded-for` on Vercel; these are the runbook checks after the user's setup |

### Website help chat interface, without AI (M4 preview, 2026-10-28)

Built at the user's request after checkpoint 15; M3 remains the current milestone.

| Check | Evidence |
| --- | --- |
| Unit tests | `npm test`: **132/132** (6 new in `support-faq.test.ts`): every listed and suggested question gets its own answer; typed variants (case, diacritics, Cyrillic, word forms) reach the right topic; greetings and thanks get short replies and anything else admits there is no answer and links to the page FAQ; emails and phone- or card-like numbers (8+ digits) get the privacy reminder while times, dates and prices do not; no answer contains an amount; links stay on the site and the `#demo` / `#questions` anchors exist |
| Browser, dev (1280 px) | Real clicks and typing: "Pomoć" opens the panel with focus in the field; "Koliko košta?" + Enter answers that prices are not published; an unrelated question gets the no-answer reply, a link to the page FAQ and the suggestions again; a phone number gets the privacy reminder; "Privatnost" expands the note; Escape closes and returns focus to "Pomoć" with the conversation kept; Enter reopens; "Novi razgovor" clears it; "Želim demo" answers with links to the simulation and the demo workspace |
| In-page links | Following "Isprobajte simulaciju" from the panel first closed the panel without scrolling. The link now closes the panel, focuses the `#demo` section and scrolls to it (instant with reduced motion); verified by the call and by `scrollY` once the hidden pane drew frames. The pane often ran at 2 frames per second, so smooth-scroll checks there are unreliable |
| Phone (390 px) | Bottom sheet 390 × 640 px, no horizontal overflow, the button hides while it is open and gets focus back on close, 16 px field text. At the page bottom the button covered "Na vrh" and the footer note; the footer now has 80 px bottom space (no overlap at 390 or 1280 px) |
| Accessibility | The in-page audit with the panel open (messages, links, privacy note) found no issues: names, labels, ARIA references, hidden icons, heading order, contrast, target sizes. No screen reader test |
| Production CSP | `npm run build` + `next start`: `style-src 'self' 'nonce-…'`, no violation while opening the panel, asking, and expanding the privacy note; no `style` attribute in the panel |
| HTTP tests | `npm run test:e2e`: **21/21** |
| Other public pages (follow-up) | The chat also appears on `/account/` and the 404 page. Its section links now point to `/#demo` and `/#questions`: on the landing page they stay on the page (panel closes, section focused, scroll started from a timeout so it also runs in background tabs); elsewhere they open the landing page, which scrolls to the section once the browser draws (seen at 110 px from the top for `#questions`). The account footer gained bottom space: at 390 px its note ends 25 px above the button. Both pages: no duplicate ids or broken ARIA references, one `main` and `h1`, no horizontal overflow; the panel opens with focus in the field and returns focus on close. 132 unit/database and 21 HTTP tests pass; build passes |
| Limits | Prepared answers only, no AI, no message delivery to the team (no contact channel exists yet); not on the demo onboarding and workspace screens, whose own controls sit at the bottom right |

### M3 checkpoint 15 — knowledge import from a web page (2026-10-28)

| Check | Evidence |
| --- | --- |
| Unit tests | `npm test`: **126/126** (15 new). `url-import.test.ts`: the public/internal address table (including 169.254.169.254, `::ffff:127.0.0.1`, NAT64, 6to4, Teredo, `fd00:ec2::254`), URL parsing (schemes, credentials, ports, `localhost`, `.local`, `.internal`, numeric forms such as `2130706433` and `0x7f.1`), and a local HTTP server reached only through an explicit test allowance: one DNS resolution per connection, no cookies or authorization sent, a name resolving to `127.0.0.1` or to a mix of public and loopback addresses refused with no request received, redirects to metadata, internal names, `file:` and credentials refused before they are requested, a redirect loop stopped after 5, 404, image and missing types, unknown encodings, declared and streamed bodies over 2 MB, a 20 MB gzip bomb, a hanging server (timeout) and a closed port. `web-knowledge.test.ts`: JSON-LD with `@graph` and HTML answers, details, definition lists with `div` groups, accordion buttons and checkbox-label accordions, headings and question lines, price and opening-hours tables, layout tables, skipped site chrome, entities, broken markup, duplicates, field caps, 300-entry cap, 50 000 nested elements, and pathological inputs (100 000 attributes, unclosed quotes, punctuation runs) |
| Fix found while testing | `questionKey` used `/[\s?!.:;,]+$/u`, which is quadratic on long punctuation runs: a heading of 80 000 "?" took 5.3 s, so a 2 MB page could block a server thread for about an hour. It now trims in a loop (80 000 characters: 1 ms), and web suggestions are capped before the duplicate check. A regression test covers 500 000 characters |
| HTTP tests | `npm run test:e2e`: **21/21**. New: through the compiled Server Action, an owner is refused `http://127.0.0.1/`, `169.254.169.254`, `[::1]`, `localhost`, `2130706433` and `10.0.0.1` with the private-network message, the app's own port with the port message, and `file:` with the scheme message; a member, an owner without MFA, and a non-member organization id get `forbidden` before any fetch; members see no import button |
| Real pages | Through the production policy from this machine: `https://example.com/` (0 suggestions), `letsencrypt.org/docs/faq/` (19), `www.rust-lang.org/learn/get-started` (11, after a redirect to `rust-lang.org`), an MDN page (196 KB); an image URL was refused as an unsupported type and an unknown host as not found |
| Browser (local stack, synthetic "Salon Ana") | The app window was minimized, so clicks were dispatched from page scripts and fields set through the form tool; a screenshot was taken afterwards. Owner Ana: "Uvezi odgovore" → "Uvoz odgovora" with "Iz fajla" / "Sa stranice sajta" (`aria-pressed`); an empty address shows the field error and focuses the field; `http://169.254.169.254/latest/meta-data/` shows the private-network alert; `letsencrypt.org/docs/faq/` (no scheme) previews 14 entries and 5 skipped as too long with the page title and host; unticking "FAQ" changes the button to "Dodaj 13 odgovora"; adding shows "Uvezeno je 13 odgovora.", autosave reports "Sačuvano", focus returns to "Uvezi odgovore", and a reload shows 16 entries from the server. The same page again: 1 new entry, 18 skipped (13 duplicates). 390 px: no horizontal overflow. File import: 2 of 3 CSV rows offered, one unticked gives "Dodaj 1 odgovor" and "Izaberi sve". The demo `/workspace/knowledge/` keeps "Uvezi iz fajla" without the source switch or address field. The audit script reported only the 18 px checkboxes, which meet WCAG 2.5.8 through its spacing exception, and a 21 px summary, now 25 px |
| Build | `npm run typecheck` and `npm run build` passed; `npm run test:recovery` **6/6** (no migration since checkpoint 14) |
| Limits | One page per import; no crawling, no PDF or Office files, no JavaScript rendering (pages that build their content in the browser yield nothing). Network-level egress rules depend on the hosting decision (risk R16) |

### M3 checkpoint 14 — SCRAM password and security evidence (2026-10-28)

| Check | Evidence |
| --- | --- |
| Unit tests | `npm test`: **111/111** (3 new): `scramVerifier` reproduces the RFC 7677 SCRAM-SHA-256 example (its server signature verifies), salts differ per call, passwords with spaces or non-ASCII characters are refused (PostgreSQL would SASLprep them); `ensureAppLogin` sends no statement containing the plain password, for a new and an existing role |
| Real logins | Every database test logs in as `aisistent_app` with a verifier set this way; `npm run test:e2e` **20/20**; `npm run test:recovery` **6/6** (a fresh target password works and the source password fails) |
| Build | `npm run typecheck` and `npm run build` passed |
| Evidence document | `docs/security/m3-evidence.md`: every row cites a test or checkpoint; it records only local evidence |

### M3 checkpoint 13 — conversation records (2026-10-28)

| Check | Evidence |
| --- | --- |
| TypeScript, build | `npm run typecheck` and `npm run build` passed |
| Database tests | `npm test`: **108/108** (9 new): members read conversations and ordered transcripts; other organizations see nothing, also by id or with a forged organization context; the runtime cannot insert, update, add messages, or call the recorder; invalid channel, end before start, blank message, over 500 messages, and a transcript pointing at another organization are refused without leftovers; members cannot delete, admins can (transcript removed, audited); only owners set the retention, invalid values refused, direct updates denied, change audited; cleanup removes conversations past each organization's own period in bounded batches; the export includes conversations, transcripts and retention without other tenants; organization deletion removes them. The cleanup CLI test now expects `conversations: 0` |
| HTTP tests | `npm run test:e2e`: **20/20** (2 new): stored conversations render for owner and member (newest open, `?c=` selects, a foreign id shows nothing), the member has no delete control and the real delete action refuses them and a foreign id, the owner's delete redirects and removes the transcript; retention through the native form (invalid 45 refused, 30 saved; an admin sees the value without the form and posting the owner's form is refused) |
| Recovery | `npm run test:recovery`: **6/6** with all 8 migrations (the synthetic dataset has no conversations; the new tables, policies, grants and functions are compared like the others) |
| Browser (local stack, three synthetic conversations) | Desktop: list with outcome chips and Belgrade times, transcript with assistant name, selecting another conversation via `?c=`, deletion with real Enter/Tab/Enter in the dialog (list then shows 2), no duplicate ids, broken ARIA references, unnamed controls or exposed icons, headings h1→h2. Firma: retention changed to 30 and 180 days; the conversations header then said "Čuvaju se 180 dana". 390 px: no horizontal overflow |
| Found and fixed | Initials of a contact-only conversation showed "+6" (now "?"); after saving the retention the select jumped back to the old value because React resets the form after an action (the select now remounts with the saved value); the delete dialog's hidden text appeared for members (the dialog now renders only for those who may delete) |

Not done: no production writer exists, so real calls or messages cannot appear until M4; the cleanup schedule is still not active (provider decision).

### M3 checkpoint 12 — accessibility pass (2026-10-28)

| Check | Evidence |
| --- | --- |
| Pages audited | Local sign-in stack (`next dev`) with synthetic data. Public: `/`, `/workspace/` (before and after loading the example), its conversations, assistant (business and review tabs) and knowledge pages, all five onboarding steps, `/account/` and an invitation link while signed out, and the 404 page. Signed in as the owner: `/account/`, organization overview, team, activity, Firma and knowledge with the import panel and both details open. At 390 px: `/`, organization overview and assistant, demo conversations |
| Found and fixed | (1) 35 lucide icons had no `aria-hidden` (29 on the landing page, the rest in the conversation demo, onboarding step markers and the setup checklist); lucide-react 0.468 does not add it. All lucide icons now carry `aria-hidden="true"` unless they have their own label. (2) `aria-controls` referenced elements that were not rendered: the landing dashboard's "Dodaj primer" form and the assistant tabs' inactive panels; now set only when the target exists. (3) Contrast below 4.5:1: conversation demo note (4.39), dashboard initials (4.03) and "Za vaš tim" chip (4.44), conversation filter counts (4.17); colours darkened to 4.9–5.5:1. The demo's "ai" footer mark is part of the logo and is now `aria-hidden`. (4) Configuration summary sections were `h3` directly under the page `h1`; now `h2`, styled as before |
| After the fixes | The audit reports no issues on any of the pages above. A new unit test fails when a lucide icon has neither `aria-hidden` nor `aria-label` (confirmed against the previous `app/page.tsx`) |
| Tests | `npm run typecheck`, `npm test` **99/99**, `npm run test:e2e` **18/18**, `npm run build` passed |
| Audit caveat | The built-in browser pane sometimes reported a 0×0 window, which produced false small-target and heading findings; the audit was repeated with a fixed 1280×800 or 390×844 viewport |

Not done: no screen reader was used, and automated checks cannot judge reading order, link wording or keyboard flows; the keyboard checks from M2 and checkpoints 7–10 still apply. Contrast was measured on solid backgrounds only; text over gradients (the landing hero) was skipped.

### M3 checkpoint 11 — production CSP without inline styles (2026-10-28)

| Check | Evidence |
| --- | --- |
| TypeScript, build | `npm run typecheck` and `npm run build` passed |
| Unit tests | `npm test`: **98/98** (3 new): the production policy has nonce-only `script-src` and `style-src`, no `'unsafe-inline'` or `'unsafe-eval'`, `frame-ancestors 'none'`, `object-src 'none'` and `upgrade-insecure-requests`; development keeps inline styles and eval; no `.tsx` file under `app/` or `components/` contains a `style` attribute or `dangerouslySetInnerHTML` |
| HTTP tests | `npm run test:e2e`: **18/18** (development server, unchanged) |
| Production server (`next start`, no database or sign-in) | `/`, `/workspace/`, `/workspace/knowledge/`, `/onboarding/`, `/account/` and an unknown path (404) send `style-src 'self' 'nonce-…'`, and their HTML contained no `style="` attribute and no `<style>` element; after the fix below, `/`, `/workspace/`, `/onboarding/business/`, `/account/` and the 404 page also had no stylesheet preload. In the browser: bar heights and animation delays of the hero, small wave, voice lines and conversation waveform equal the previous inline values; the conversation progress bar advanced (39% after 6 s, 100% at the end) with its width set through the CSSOM; the demo setup bar showed 4 of 4 at full width; a `securitypolicyviolation` listener recorded nothing and the console was empty on a fresh tab; the 404 page renders the Serbian card |
| Found and fixed during the check | The first version of `app/error.tsx` imported the account CSS module; as the root error boundary it made Next.js preload that stylesheet on every page (a console warning). The error and 404 pages now use global classes |
| Not verified | The error page and `global-error` were not triggered in the browser; organization and account pages were not loaded under the production policy (they need the sign-in stack, which runs only in development), but they share the checked components and the source test covers them |

### M3 checkpoint 10 — account sessions and sign-out on all devices (2026-10-28)

| Check | Evidence |
| --- | --- |
| TypeScript, build | `npm run typecheck` and `npm run build` passed |
| Database tests | `npm test`: **95/95** (3 new): users list only their own unexpired sessions and only times; without a user context nothing is listed and ending is refused; ending removes all of that user's rows (expired included), leaves another user's session, records `auth.sessions_end` with the count, and is harmless to repeat |
| HTTP tests | `npm run test:e2e`: **18/18** (1 new): two sign-ins of one user and one of another; the account page shows "Aktivnih prijava: 2"; the real Server Action returns `done`; both of the user's devices are signed out on their next request; the other user stays signed in; the audit count is 2 |
| Browser (local stack) | A second device signed in with `curl`, then the browser: "Aktivnih prijava: 2" with Belgrade times. Clicking the button ended both sessions, went through `/auth/logout` and the mock provider to `/`; the `curl` device then got the sign-in page; `/account/` in the browser showed "Prijavite se". After signing in again: "Trenutno ste prijavljeni samo ovde." No horizontal overflow at 390 px |
| Recovery rehearsal | `npm run test:recovery`: **6/6** on 2026-10-28 with all 7 migrations, so it now also covers 0006 (checkpoint 8) and 0007. Tools: EDB `pg_dump`/`pg_restore` 17.11 from the official Windows zip `postgresql-17.11-1-windows-x64-binaries.zip` (get.enterprisedb.com over HTTPS, 340,719,294 bytes, SHA-256 `6eabdf00d2893713b75db4336a23c3fdf505f056e217ec6e2e95d901750cfea3`); only `pgsql/bin` was extracted. The PostgreSQL binaries in that zip carry no Authenticode signature (only StackBuilder does); the user approved using them. Restore 247 ms, whole run 15.3 s, archive SHA-256 `22792877b4d9cc183e231bab8c79ba6d03877c90c693d4b630810d6e0ba6bb38`, 10 tables including 7 migration records. The zip was deleted afterwards; the extracted tools stay outside the repository in `%TEMP%\aisistent-pg17-client\extract\pgsql\bin` |

Limitations: sessions at the identity provider (Auth0 single sign-on) on other devices remain, so such a device can sign in again without a password until that session ends; the list cannot say which entry is this device, because no device data is stored and the current session's id is not exposed by the SDK.

### M3 checkpoint 9 — knowledge import from files (2026-10-27)

| Check | Evidence |
| --- | --- |
| TypeScript, build | `npm run typecheck` and `npm run build` passed |
| Unit tests | `npm test`: **92/92** (9 new parser tests): CSV with header, comma or semicolon, quotes, doubled quotes and line breaks in quotes; no header, blank rows, extra columns, line numbers of skipped rows; tab-separated `.txt` as a table and text blocks with `P:`/`O:` and numbering prefixes; too-long values skipped, not shortened; duplicates against the base and within the file regardless of case, spacing and final punctuation; the overall limit; control characters; UTF-8 with and without BOM, UTF-16 with BOM, Windows-1250; empty, over-256 KB and binary (ZIP/xlsx signature) files refused |
| HTTP tests | `npm run test:e2e`: **17/17**, unchanged. Import runs in the browser; its saves use the existing, HTTP-tested Server Action |
| Browser (local stack, synthetic "Salon Ana" with 3 entries) | Files were supplied to the file input as `File` objects from page scripts, not through the operating system's file dialog. Semicolon CSV: preview of 2 entries, 3 skipped with reasons (an existing question written without "?", an answer over 400 characters, a missing answer); "Dodaj 2 odgovora" shows the status, returns focus to "Uvezi iz fajla", autosave reports "Sačuvano", and a reload shows 5 entries from the server. Windows-1250 CSV: correct č, ć, š, đ, ž plus the encoding note. Text file with `P:`/`O:` and `1.` prefixes: 2 entries. `.xlsx`: "Ovo nije tekstualni fajl". 300 KB: size message. The same CSV again: "Nema novih odgovora za uvoz" and no add button. Real Tab from the panel heading reaches the format help, then the file picker, whose label shows the focus ring. 390 px: no horizontal overflow; long file names wrap. Demo `/workspace/knowledge/`: the empty state offers import; a text file adds 2 entries to the tab's draft in `sessionStorage`. Member Mila: no import button and no file input |
| Not run | `npm run test:recovery` (no PostgreSQL 17 client tools on this machine); this checkpoint changes no database code |

Limitations: no import from a website URL and no `.xlsx` reading (save as CSV first); existing answers are never replaced (duplicates are skipped); imports have no audit event of their own.

### M3 checkpoint 8 — organization export, leaving, and deletion (2026-10-27)

| Check | Evidence |
| --- | --- |
| TypeScript, build | `npm run typecheck` and `npm run build` passed; `/org/[organizationId]/settings` and `/org/[organizationId]/export` render dynamically |
| Database tests | `npm test`: **83/83** (12 new). Export holds the organization's members, invitations, configuration, knowledge, and activity, and none of: token hashes, sign-in subjects, other organizations' data; export is audited; admins, members, and non-members cannot export. Members leave and lose access; the last owner cannot leave until another owner exists; non-members cannot leave. Deletion refuses admins, a wrong or empty name, and non-members; the runtime role cannot delete organizations directly; a successful deletion removes memberships, configuration, knowledge, invitations, and the activity log, keeps one deletion event, keeps user accounts, and leaves other organizations untouched. Concurrency: two owners leaving at once keep one owner; a deletion queued behind the deleting owner's demotion is refused |
| HTTP tests | `npm run test:e2e`: **17/17** (3 new) through the real SDK, proxy, Server Actions, and mock provider. Export: owner download with JSON, attachment name, and `no-store`; cross-site `Sec-Fetch-Site` 403; admin 403; non-member 404; signed out 401; owner without MFA 403; only the successful export audited. Deletion through the native form: wrong name refused, owner without MFA sees no form and is refused when posting it, exact name gives 303 to `/account/?status=organization-deleted`, data gone, organization pages 404. Leaving through the Server Action: last owner refused, member leaves and then gets 404 |
| Browser (local stack, synthetic "Salon Ana") | Owner page at desktop width: export, leave note for the only owner, delete section. Export fetched from the page: 200, attachment name, three members, three knowledge entries (not saved to disk). Delete button stays disabled for "Salon An" and enables for the exact name; the disabled style is grey. Member Mila: "Podatke firme preuzima vlasnik", no delete section; leaving with real Tab/Enter in the dialog lands on `/account/?status=left` without the organization. Admin Marko: no export or delete. At 390 px: seven tabs in rows of four and three, no horizontal overflow; deletion with typed name, Tab, Enter lands on the account page with the confirmation |
| Not run | `npm run test:recovery` (no PostgreSQL 17 client tools on this machine). The rehearsal reads tables and migrations generically, so migration 0006 needs no change there, but it has not been executed with it |

Limitations: deleted data stays in database backups until they expire, and no backup retention period has been chosen (see the runbook). Export is JSON for machines and support, not a re-import format; there is no import. Email notifications to other members about a deletion do not exist.

### M3 checkpoint 7 — read-only views and MFA step-up (2026-10-27)

Checked in the Claude desktop app's built-in browser against `next dev` with a temporary database and the mock provider, seeded with synthetic data ("Salon Ana": owner Ana, admin Marko, member Mila; complete example configuration). MFA on the mock was switched per sign-in.

| Check | Evidence |
| --- | --- |
| Non-MFA owner notice (the open follow-up) | Shown on overview, assistant, and team. Real Tab presses from the page start: skip link, wordmark, six navigation links, "Nalog i firme", then "Dvofaktorska potvrda" (10th stop) with a visible 3px focus ring. At 390 px the link now sits under the message (before: text squeezed into a narrow column); no horizontal overflow |
| Defects found and fixed | (1) Assistant page in read-only mode rendered editable-looking inputs; typing changed nothing. Now a read-only summary. (2) Team page for a non-MFA owner showed role selects, remove buttons, and the invite form; every action returned the MFA error. Now read-only until step-up. (3) Clicking "Dvofaktorska potvrda" ended at `/account/?status=login-failed`: `max_age=0` makes the SDK require `auth_time`, which the mock omitted (Auth0 includes it). Mock fixed; step-up returns to the organization |
| Step-up in the browser | Non-MFA owner → "Dvofaktorska potvrda" → MFA sign-in → `/org/<id>/` with the notice gone, "Uredi odgovore" back, and the team invite form present |
| Member view | Mila: "Samo pregled" notice, assistant summary instead of forms, "Pogledaj odgovore" / "Pogledaj podešavanje asistenta", sidebar "Samo pregled" text, no step-up notice; no overflow at 390 px |
| Tests | `npm run typecheck` and `npm run build` passed. `npm test`: **71/71**. `npm run test:e2e`: **14/14**, including the new "workspace step-up link signs in again with MFA and returns to the organization with editing restored"; with `auth_time` removed from the mock that test fails, so it guards the fix |
| Not run | `npm run test:recovery`: this machine has no PostgreSQL 17 client tools (`pg_dump`). No migration, database function, session, or authorization rule changed, only UI gating and the test mock |

Dev-only observation: right after `next dev` starts (or restarts while a tab from the previous server is open), an organization page can reload in a loop. The server log shows repeated `✓ Compiled in 0ms` and GET lines, with no browser error; reading Next 16.4.2's dev server, the likeliest cause is its Turbopack "HMR hash mismatch" reload when compiling the page bumps the HMR version. It never occurred on `/`. Closing the tab and opening the page again (once needed twice) ended it. `next build`/`next start` are unaffected; no app change is needed.

### CI recovery follow-up (2026-10-22)

Updated `docs/ci/demo-checks.yml.example` to use `ubuntu-24.04`, install only PostgreSQL 17 clients from the official signed repository, select the versioned client directory, and run `npm run test:recovery` before the HTTP suite and build. Template changes now match the push/PR path filters. Static review, installation-block `bash -n` and `git diff --check` passed. No application changes, dependency changes or deployment occurred; application test suites were not rerun. The Ubuntu install and workflow have not executed on GitHub, and workflow-write access is still required for activation.

The separate notice browser check remains open: the browser tool refused access to the local tab under its URL security policy on this attempt. No alternate browser access was attempted and no new visual/keyboard pass is claimed.

### M3 checkpoint 6 — synthetic logical recovery (2026-10-22)

- `npm run test:recovery`: **6/6 passed** (one parent test and five scenario subtests), PostgreSQL 17 disposable servers with EDB `pg_dump`/`pg_restore` **17.11** on Windows. Synthetic archive snapshot: `2026-10-22T08:26:53.027Z`; SHA-256 `53c337adda2a965c2be4945ed6529db62259ea6bbe8e78b76377a49ecc3ce594`. Restore command: **194 ms**; whole test run including teardown: **12.31 s**. These timings are not a production RTO estimate.
- Exact snapshot counts/digests matched for all 10 tables: 2 organizations, 4 users, 2 memberships, 2 configs, 2 knowledge entries, 8 audit events, 1 session, 2 invitations, 1 rate bucket and 5 migration records. Ownership, effective ACLs, RLS policies, function definitions, indexes and constraints matched before migration verification or access cleanup.
- Different application password worked; the source password failed on the target. Owner escalation, direct session/rate-table access, forged cross-tenant access and pre-snapshot removed-member access were denied. A post-snapshot config edit was intentionally absent from the recovered snapshot.
- Sessions/invitations revoked after the snapshot were demonstrably revived by a raw restore, then invalidated by explicit target-only cleanup. Fresh session-store writes and repository saves worked, including the restored audit identity sequence. Session storage is not a full identity-provider sign-in test. Post-snapshot membership/role/identity revocations still require external reconciliation before traffic resumes.
- Existing regressions: `npm test` **71/71 passed**, `npm run test:e2e` **13/13 passed**. No dependencies, production code, migrations or UI changed. Existing installed dependencies were reused; `npm ci` was not repeated for this checkpoint.
- `npm run typecheck`, `npm run build` and `git diff --check` passed after the implementation. The build remains a Node.js application; no deployment or UI/browser acceptance is claimed for this checkpoint.
- Test teardown removed both temporary clusters and the dump. No customer data, provider credentials or deployed service were used. The client tools were obtained from the official EDB portable archive and kept only in ignored local tooling; future agents need their own PostgreSQL 17 clients as described in the runbook. Managed backup encryption/retention, PITR, real recovery targets, object files and the existing small browser notice follow-up remain unverified.

### M3 follow-up — invitation HTTP authorization (2026-10-21)

A new regression calls the real invitation Server Action through HTTP. It rejects anonymous callers, a verified user with the wrong email, and an older unverified session even after another session of the same user verifies the shared database profile. Denied requests leave both membership and invitation acceptance unchanged; the verified matching session then accepts successfully and receives exactly the invited role. All identities and data are synthetic.

Validation: `npm run test:e2e` **13/13 passed** and `npm run typecheck` passed. Only test code and documentation changed; the 71-test unit/database suite and production build were not rerun for this follow-up. M3 remains open and its next implementation task is unchanged.

### M3 checkpoint 5 — review and operational safeguards (2026-10-21)

| Check | Evidence |
| --- | --- |
| Dependency installation | `npm ci` passed from the lockfile; npm reported zero known vulnerabilities at installation time. This is not an independent security audit. |
| Claude baseline | First 51-test run had one flaky purge assertion caused by random sign-in cleanup. The original seven HTTP tests passed. New deterministic expiry fixture and removal of random cleanup resolve that failure. |
| Unit/database regression suite | `npm test`: **71/71 passed** against disposable PostgreSQL 17. Covers atomic admission under concurrency, bounded counters, expiry, ACLs, cleanup batching/locks/preservation, CLI least privilege, redacted errors, team races, upgrade reconciliation and previous tenant/session tests. |
| HTTP integration suite | `npm run test:e2e`: **12/12 passed** through the real SDK, Next proxy/actions and mock identity provider. Includes native forms, user budgets across sessions, independent users, 429/retry headers, prefetch/XFF spoofing, 503 failure/recovery, actual workspace save without MFA and removed-member denial. |
| TypeScript and production build | `npm run typecheck` and `npm run build` passed after implementation and the final test-only TypeScript annotation fix. |
| Targeted browser check | Non-MFA owner view displayed the warning and step-up link; editing controls absent. DOM measurements at 1440 and 390 px found no horizontal document overflow. |
| Browser limitations | Screenshot capture and keyboard traversal were interrupted by browser-tool context/capture errors. Full visual/keyboard confirmation of this small notice remains pending; no screenshot review or complete accessibility audit is claimed. |
| Production evidence | No real provider tenant, deployment, ingress trust test, scheduled cleanup, alert-delivery test or backup restore drill. The runbook describes required operator actions and evidence. |

The HTTP test agent reached its usage limit after writing tests. The primary agent completed trailing-slash corrections, test isolation, the actual workspace-action MFA regression, TypeScript fixes and all final checks. Historical checkpoint verification below describes the earlier source, not current full launch readiness.

### M3 checkpoint 4 — team management (2026-10-21)

| Check | Evidence |
| --- | --- |
| TypeScript, build | Passed; `/invite/[token]`, `/org/[organizationId]/team`, `/org/[organizationId]/activity` render dynamically |
| Tests | `npm test`: 51 of 51 (15 new team tests: hashed tokens not readable by the app; preview; wrong or unverified email cannot accept; accepting once, idempotent for the same user, rejected for others; no re-invite of members; revoked and expired links rejected; a new invitation replaces the open one; only owners invite, revoke, change roles, or remove, including against other organizations; last-owner protection; removal ends access; invalid roles; audit log contents and member denial). `npm run test:e2e`: 7 of 7 |
| Browser, two to four mock users | Ana creates "Salon Ana", invites Marko (admin) and Petar (member); signed out, the invite page reveals nothing; Jelena with Marko's link sees "Prijavljeni ste drugim nalogom" and no accept button; Marko accepts and sees Tim (read-only) and Aktivnost; Ana demotes Marko, is refused when demoting herself as the last owner (message shown, select reverts), removes Marko; the activity log lists the changes with names; Marko then gets 404 and no organization on `/account/`; Mila (member) sees "Samo pregled", no Aktivnost, no knowledge editing, and onboarding redirects to the overview; at 390 px the six-item navigation uses three columns without overflow |
| Bug found and fixed | The invitation page set `referrer: no-referrer`, which makes browsers send `Origin: null` on a no-JavaScript form POST; Next.js then rejected the Server Action ("Invalid Server Actions request"). Reproduced with a native `form.submit()`, removed the meta, and the same native submit then joined the organization |

Not verified: real email delivery (not built), invitation links over https on a deployed host, and MFA-gated team changes with a real tenant.

### M3 checkpoint 3 — organization workspace (2026-10-21)

| Check | Evidence |
| --- | --- |
| TypeScript and build | `npm run typecheck` and `npm run build` passed; `/org/[organizationId]` routes render dynamically |
| Tests | `npm test`: 36 of 36 (4 new unit tests for stored-config round trip, shape rejection, and limits; 5 new database tests: first save assigns server ids and writes an audit event, later saves update/delete/add by id, stale revision rejected with no changes, members cannot save, another organization's knowledge ids become new rows and the original is untouched). `npm run test:e2e`: 7 of 7 still pass |
| Browser (local sign-in stack) | Sign-in → create "Salon Ana" → redirected to its onboarding → salon template, name edit, review, finish → overview shows "Salon Ana · Vlasnik" and "Sačuvano"; adding a knowledge entry and reloading the page keeps all four entries and nothing is in sessionStorage; unknown and malformed organization ids return 404 without leaking names; two tabs: tab B's save persists, tab A's stale save shows the conflict notice and does not overwrite; the demo `/workspace/` still uses sessionStorage, keeps its reset and example buttons, and links to `/workspace/...`; no horizontal overflow at 390 px with the compact save status visible |

Not verified: a member's read-only view in the browser (no invitations yet, covered only by database tests), very slow networks, and simultaneous edits of the same knowledge entry beyond the revision check.

### M3 checkpoint 2 — sign-in (2026-10-21)

| Check | Evidence |
| --- | --- |
| TypeScript and build | `npm run typecheck` and `npm run build` passed; `/account` renders dynamically behind the proxy |
| Database tests | `npm test`: 27 of 27 passed, including 7 session-store tests (round trip; hashed id and encrypted payload; inactivity and absolute expiry; expired, tampered, wrong-key, and swapped payloads rejected; update-only-existing; delete; back-channel logout by `sid`/`sub`; no direct table access for the runtime role; purge) |
| End-to-end | `npm run test:e2e`: 7 of 7 passed through the real SDK, proxy, session store, and database with a mock OpenID Connect provider: signed-out page; sign-in creates the user, one server-side session, and an `HttpOnly`, `SameSite=Lax` cookie; the table contains neither the email nor the cookie value; altered cookies are signed out; logout deletes the session and an old cookie cannot be replayed; without MFA the page asks for step-up; `returnTo` to another site stays on this origin; `/auth/access-token` is disabled |
| Browser | With `npm run dev:local-auth`: sign-in, a too-short organization name showing an inline error with the value kept, creating "Studio Mila" (listed as Vlasnik), and logout; `document.cookie` was empty while signed in; no console errors; no horizontal overflow at 529 px |

Not verified: a real Auth0 tenant, Universal Login, passkeys or OTP enrollment, back-channel logout from Auth0, production cookies over https, and Render. The dev server briefly reloaded the page in a loop right after startup in the hidden browser pane, then settled; this did not occur in the production build.

### M3 checkpoint 1 (2026-10-21)

| Check | Evidence |
| --- | --- |
| TypeScript and build | `npm run typecheck` and `npm run build` passed; all pages render dynamically behind the CSP proxy; `/api/health` is a dynamic route |
| Database tests | `npm test`: 20 of 20 passed against PostgreSQL 17.10, with migrations run by a non-superuser `CREATEROLE` owner like Render's default user |
| Roles | The app login is not superuser, lacks BYPASSRLS, is not a member of the owner, cannot `SET ROLE` to it, cannot disable RLS, and cannot write memberships directly |
| Tenant isolation | No rows without context; non-members cannot open another organization; a forged `app.organization_id` still hides and protects other tenants' rows; inserts into another tenant fail RLS; updates and deletes affect 0 rows |
| Roles in an organization | Members read but cannot change configuration or knowledge and cannot read the audit log; audit events cannot name another actor; a removed member is refused on the next request |
| Writes | Optimistic configuration revisions reject stale saves; transaction-local context does not leak between pooled transactions; malformed ids are rejected before SQL |
| Deploy command | `node scripts/db/migrate.ts` with Render-style environment applies migrations, is idempotent, and creates a working `aisistent_app` login reachable through the derived connection string |
| Production server | `next start` locally: CSP nonce on every page script (15 of 15), security headers present, health returns `{"status":"ok"}` with `no-store`; landing playback, workspace example loading, and conversations work with no console errors |

Not yet verified: any Render deployment (no account exists yet), whether Render's default user has `CREATEROLE` (needed by migration 0001), Auth0, R2, backups and restore, and HTTP-level authorization (no API routes yet).

### M2 (2026-10-21)

Checked in the Claude desktop app's built-in browser against `next dev` on port 4311 (port 4310 was occupied by another local process). The browser pane was hidden for most of the session, so most interactions were driven through DOM events and accessibility-tree reads; real keyboard input was used where noted.

| Check | Evidence |
| --- | --- |
| TypeScript and production build | `npm run typecheck` and `npm run build` passed after the final changes; static export generated 14 routes, including five onboarding steps and four workspace pages |
| Complete onboarding path | Empty draft → industry → business → hours → assistant → review → "Završi podešavanje" → workspace overview with confirmation message |
| Validation states | Missing industry, short business name, invalid website, service row without a name, no services, end time before start, no open days, short greeting, empty knowledge question/answer; error summary focus and summary links focusing fields; errors clear as fields are fixed |
| Step gating | Direct load of `/onboarding/hours/` on an empty draft shows the blocked notice; `/onboarding/` resumes at the first incomplete step |
| Industry templates | Switching between unedited templates replaces silently; after an edit, the replace/keep/cancel confirmation appears and "keep" preserves entered details |
| Draft persistence | Data survives client navigation between onboarding and workspace and a full reload in the same tab |
| Error and loading states | Malformed stored draft discarded with a dismissible notice; simulated storage write failure shows the in-memory warning; loading state renders before hydration |
| Empty states | Workspace before onboarding, conversations before onboarding, conversation search with no results, empty knowledge base, knowledge search with no results |
| Workspace pages | Conversation filters, search, selection; assistant tabs with live validation and per-tab problem counts; review tab edit buttons; knowledge add/edit/delete/search/restore; draft reset dialog; complete-example loading; flash message cleared on navigation |
| Keyboard | Real Tab/Arrow/Enter input in onboarding (radio cards selectable with arrows, Enter submits, focus moves to the next step heading); tablist Arrow/Home/End handling; native dialog Escape returns focus; skip links present |
| Layout | No horizontal page overflow at 390 px for all workspace pages, assistant tabs, all onboarding steps, and the landing page; desktop checked at 1440 px for overview, conversations, and review |
| Contrast | New text/surface pairs computed at 4.9:1 or higher (status chips, warnings, errors, placeholders, locked steps); disabled controls are below that by design |
| Console | No errors logged during the session |

Limitations: no automated end-to-end or accessibility test suite exists; no screen reader was used; time inputs follow the browser's locale (an English-locale browser showed 12-hour format); the M1 landing interactions were not re-tested beyond rendering and overflow, as their code is unchanged except for the shared `Brand` extraction and new links.

### M1

| Check | Evidence |
| --- | --- |
| Production build and TypeScript | Passed on 2026-10-21, including static export |
| Desktop/mobile layout | Browser checked at 1440 px and 390 px; no horizontal overflow after corrections |
| Interactions | Four scenarios, playback controls, knowledge editor, conversation selection, mobile navigation, FAQ |
| Contrast correction | Secondary labels darkened; reviewer scored the targeted correction resolved at 4.83:1 to 5.95:1 |
| Production integrations/security | Not implemented or tested |

CI runs on GitHub for every change to `demo/**`, `docs/ci/**` or the workflow (`.github/workflows/demo-checks.yml`, identical to `docs/ci/demo-checks.yml.example`): TypeScript, unit/database, synthetic recovery, HTTP checks, the production build and a dependency audit. The agent's GitHub credential lacks the `workflow` scope, so changes to the workflow file go through the user in GitHub's web editor (`docs/ci/README.md`). Read a run's test counts from its public check-run annotations.

## Provider setup (user actions)

Agents must not create accounts or handle credentials. The user opens these in the company's name, with a company email and card, MFA on, and a second owner where supported:

The Vercel project exists and runs the demo without a database (user, 2026-10-28). The configuration for the database is in the repository since checkpoint 16; the exact steps, variables and checks are in the runbook section ["Vercel and Supabase setup"](operations/RUNBOOK.md#vercel-and-supabase-setup).

1. **Supabase:** project in **Frankfurt**, Data API off, SSL enforced; download the CA certificate; session-pooler URL for migrations, transaction-pooler URL with `aisistent_app.<project-ref>` for the app (runbook).
2. **Vercel:** Hobby during development (non-commercial use only; Pro before launch or when a second person needs access). Root directory `demo`; Production variables from the runbook table; redeploy after setting them.
3. **Auth0:** create a tenant with the **EU** locality, then:
   - Applications → Create Application → **Regular Web Application** (e.g. "aisistent staging").
   - Allowed Callback URLs: `https://<vercel-host>/auth/callback`. Allowed Logout URLs: `https://<vercel-host>/`. Leave Allowed Web Origins empty.
   - Authentication: keep the Username-Password database connection; email verification emails are on by default. Optional: Google.
   - Done on 2026-11-02: One-time Password and the post-login Action, with a real step-up that set the `mfa` amr value (runbook, "Two-step sign-in (Auth0 MFA)"). Required before real data: `AUTH_REQUIRE_MFA=true` in Vercel, and a plan whose factors outlast the trial.
   - Optional: Back-Channel Logout URI `https://<vercel-host>/auth/backchannel-logout`.
   - For local tests with `npm run dev:auth0`, also add `http://127.0.0.1:4320/auth/callback` (callback) and `http://127.0.0.1:4320/` (logout).
   - Enter the Auth0 values in Vercel as listed in the runbook. Never paste these values into chat or commits.
4. **Voice test call (optional, for testing):** LiveKit Cloud (free Build plan), Soniox (pay as you go) or Deepgram, and Azure Speech in an EU region; steps in the runbook, "Voice test call (LiveKit)". The worker runs on the user's computer from `voice/`.
5. **Later:** Cloudflare DNS for the domain, and the domain's records for Lettermint (runbook, "Invitation email (Lettermint)"). Private storage (Supabase Storage or R2) only when uploads start.
6. Before launch and real customer data, not earlier: have a lawyer confirm once whether the providers' data processing agreements are enough or Serbian Commissioner SCCs are also needed, and keep copies.

## Next agent's first steps

1. Inspect `git status`, the current branch, and remote before editing. Preserve any unfinished changes.
2. Read this handoff, `AGENTS.md`, `docs/MILESTONES.md`, `docs/architecture/security-and-billing.md`, and `docs/architecture/m3-platform-options.md`.
3. Install locked dependencies and run `npm run typecheck`, `npm test`, and `npm run build`. Read the relevant installed Next.js guide before framework changes.
4. Checkpoint 15 added knowledge import from a public web page (`lib/import/`; keep its SSRF checks and tests); checkpoint 14 added the SCRAM password and the [security evidence and risk register](security/m3-evidence.md); checkpoint 13 added durable conversation records (writer granted in M4); checkpoint 12 was an accessibility pass; checkpoint 11 removed inline styles from the production CSP and added Serbian 404/error pages; checkpoint 10 added the account session list and sign-out on all devices; checkpoint 9 added knowledge import from CSV/text files; checkpoint 8 added organization export, leaving, and deletion. The non-MFA owner notice check is complete (checkpoint 7). Read-only sessions must not see inputs or actions that the server will refuse: keep using `readOnly` from the draft context and `canChange` on the team page for new screens.
5. The provider-independent logical backup/restore rehearsal is complete. Keep `npm run test:recovery` passing when migrations or authorization/session behavior changes; provide PostgreSQL 17 client tools first (runbook setup). Do not recreate the rehearsal or treat it as production recovery proof.
6. Next: the user deletes the local `.env.supabase.local` and `.env.vercel.local` and may delete the extra `aisistent-eight` Vercel project. Sentry works and its alert email arrives (runbook, "Error reporting (Sentry)"). Do not use Sentry's Vercel integration or wizard: they would add a token, tunnel route and tracing. Invitation emails are built, and the first real email arrived on 2026-11-02 and its invitation was accepted on the live site. The variables and the token were removed afterward, so email stays off until a domain exists (runbook, "Invitation email (Lettermint)"). The user has no domain until the project is ready to publish, so delivery to other people waits for it and links stay copyable. The real MFA step-up works (2026-11-02); `AUTH_REQUIRE_MFA=true` is on in Vercel since 2026-11-02 and the step-up brings editing back on the live site. Before real data: reset the owner's exposed recovery code, and keep factors past the trial (around 2026-11-19) or turn the requirement off. CI is active and green on GitHub (2026-11-02). The restore drill passed against Supabase on 2026-11-03. The sign-in on a restored copy passed the same day. Next: R21 and R22 are resolved on Supabase (2026-11-03). Next: decide backups before real data (R7: Supabase's Free plan keeps none), check the MFA step-up after the Auth0 trial ends around 2026-11-19 (R2), and choose private storage when uploads start. Then decide backups: Supabase's Free plan keeps none (R7). Onboarding still pre-fills industry examples into real firms; the overview flags them, and a later step could start firms empty. Private object storage and its restore test still need implementation; provider choice remains open. After the identity decision, also end the provider's sessions when a user signs out everywhere (checkpoint 10 ends only application sessions).

Local testing: `npm run dev:local-auth` and `npm run test:e2e` each start their own `next dev`; stop any other dev server for this project first, because two dev servers on one project directory conflict. If an organization page keeps reloading right after the dev server starts, close the tab and open it again (see checkpoint 7). If it keeps happening, stop the dev server and delete `demo/.next/dev`: on 2026-10-28 a 603 MB cache shared by earlier dev and test servers kept the loop going, and a fresh cache ended it. Stopping `npm run dev:local-auth` with Ctrl+C removes its temporary database; killing the process instead leaves `%TEMP%\aisistent-pgdata-*` folders, which are safe to delete when no `postgres` process is running (ten such folders were removed on 2026-10-28).

Known risks to resolve during M3: the owner URL stays out of the web environment as long as migrations run outside the Vercel build (checkpoint 16); the logged `ALTER ROLE ... PASSWORD` risk is resolved (SCRAM verifier, checkpoint 14); URL imports make outbound requests from the web service, so the deployed network should also block private ranges and metadata addresses (R16); the development CSP still allows `'unsafe-inline'` styles and `'unsafe-eval'` (production does not); the CI template's `npm test` step has never run in GitHub; deleted organizations remain in backups until backup retention expires, and a restore must reapply deletions made after the snapshot (runbook).

Do not add real payment collection or live provider calls merely to make the UI appear complete. Those belong to their milestones and require the corresponding controls.

## GitHub handoff

Target remote: `https://github.com/aionogi/aisistent.git`.

The root repository tracks `demo/` as ordinary files, with no nested Git repository. Private preview publishing uses ignored `.site-publish/` staging so its separate source workflow does not replace the GitHub remote.

Use small, descriptive commits and milestone tags named `milestone-N-name`. Published tags: `milestone-1-interactive-demo` and `milestone-2-app-shell`. Only mark future milestones released after their source and tag are pushed successfully. Never commit `.env` files, provider credentials, `node_modules`, `.next`, `out`, or local runtime helpers such as `.claude/launch.json`.

## Suggested continuation instruction

Read `AGENTS.md`, `CLAUDE.md`, `docs/HANDOFF.md`, `docs/MILESTONES.md`, `PRODUCT.md`, `demo/DESIGN.md`, `docs/architecture/security-and-billing.md`, `docs/architecture/m3-platform-options.md`, and `docs/operations/RUNBOOK.md`. Continue from current main: M1/M2 complete, M3 checkpoint 15 (knowledge import from a web page with SSRF controls) implemented, hosting and identity still provisional. Staging work needs the provider decision and user-created accounts; ask the user before starting provider-independent items from "Known risks". Do not redo the limiter, logs, cleanup, fixed team races or restore rehearsal. Keep recovery tests current when protected data paths change. Do not deploy, create provider accounts, choose billing, or add live AI/telephony. Finish with actual checks, a clear partial/completed checkpoint, updated handoff, commit and push.

## Open decisions for later phases

Planned in M4 since 2026-10-28: an AI support chat on the aisistent website for visitors' questions (acceptance criteria in [MILESTONES.md](MILESTONES.md#website-support-chat-requested-2026-10-28)); it needs the AI provider decision. At the user's request its interface already exists without AI (see "Website help chat interface" in the verification record). Open user decision: a contact email or form the team receives for demo and contact requests; until then the chat says contacting the team through the site is not available.

Private storage, AI and telephony providers, retention/recovery targets, merchant approval, prices, currencies, and trial/grace policies remain open. Provider references in the architecture document are research candidates and need current verification when that phase begins.
