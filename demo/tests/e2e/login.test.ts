import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { RATE_POLICIES } from "../../lib/operations/rate-limits.ts";
import { DEFAULT_MOCK_USER, startLocalAuthStack, TEST_ASSISTANT_KEY, TEST_EMAIL_TOKEN, TEST_VOICE, type LocalAuthStack } from "../support/local-auth-stack.ts";
import { startMockAnthropic, type MockAnthropic } from "../support/mock-anthropic.ts";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { addKnowledge, createOrganization, provisionUser, saveWorkspace } from "../../lib/db/repositories.ts";
import { withOrganization } from "../../lib/db/context.ts";
import { recordConversation } from "../../lib/db/conversations.ts";
import { createInvitation } from "../../lib/db/team.ts";
import { toStoredConfig } from "../../lib/workspace/persistence.ts";
import { applyIndustryTemplate, chooseIndustry, createEmptyDraft, createEmptyOrganizationDraft } from "../../lib/workspace/templates.ts";

// Full sign-in round trip through the real Auth0 SDK, proxy, session store,
// and database, with a mock OpenID Connect provider standing in for Auth0.

let stack: LocalAuthStack;
const CRON_SECRET = "test-only-cron-secret-0123456789abcdef";
// Stands in for Sentry for the whole run, so every failure below passes through reporting.
const REPORTING_PORT = 4591;
const reportedEnvelopes: string[] = [];
let reportingServer: Server;
// Stands in for Lettermint.
const EMAIL_PORT = 4592;
type SentEmail = { token: string | undefined; body: { from: string; to: string[]; subject: string; text: string; html: string; settings: unknown } };
const sentEmails: SentEmail[] = [];
let emailStatus = 202;
let emailServer: Server;
// Stands in for Anthropic's Messages API.
const ASSISTANT_PORT = 4594;
let assistantMock: MockAnthropic;
before(async () => {
  assistantMock = await startMockAnthropic(ASSISTANT_PORT);
  emailServer = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      sentEmails.push({ token: request.headers["x-lettermint-token"] as string | undefined, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) as SentEmail["body"] });
      response.writeHead(emailStatus, { "content-type": "application/json" }).end("{}");
    });
  });
  await new Promise<void>((resolve) => emailServer.listen(EMAIL_PORT, "127.0.0.1", resolve));
  reportingServer = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      reportedEnvelopes.push(Buffer.concat(chunks).toString("utf8"));
      response.end("{}");
    });
  });
  await new Promise<void>((resolve) => reportingServer.listen(REPORTING_PORT, "127.0.0.1", resolve));
  stack = await startLocalAuthStack({ appPort: 4391, issuerPort: 4491, quiet: true, cronSecret: CRON_SECRET, sentryDsn: `http://testkey@127.0.0.1:${REPORTING_PORT}/1`, emailApiUrl: `http://127.0.0.1:${EMAIL_PORT}`, assistantApiUrl: assistantMock.url, voice: true, deletableIdentities: ["mock|odlazi"] });
}, { timeout: 180_000 });
after(async () => {
  await stack?.stop();
  await new Promise((resolve) => reportingServer?.close(resolve));
  await new Promise((resolve) => emailServer?.close(resolve));
  await assistantMock?.stop();
});
beforeEach(async () => {
  await stack.db.admin.query("DELETE FROM app.rate_limit_buckets");
  await stack.db.admin.query("DELETE FROM app.auth_sessions");
});

/** Minimal browser: keeps cookies for the app origin and follows redirects across the app and the mock provider. */
class Browser {
  readonly cookies = new Map<string, string>();
  readonly setCookieHeaders: string[] = [];

  async get(url: string): Promise<{ response: Response; url: string; body: string }> {
    let current = new URL(url, stack.appUrl);
    for (let hop = 0; hop < 12; hop++) {
      const isApp = current.origin === new URL(stack.appUrl).origin;
      const headers: Record<string, string> = {};
      if (isApp && this.cookies.size) headers.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
      const response = await fetch(current, { headers, redirect: "manual" });
      if (isApp) this.store(response);
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        current = new URL(location, current);
        continue;
      }
      return { response, url: current.toString(), body: await response.text() };
    }
    throw new Error("Too many redirects");
  }

  /** Submit the server-rendered native form without a Next-Action header. */
  async post(url: string, form: FormData, additionalHeaders: Record<string, string> = {}): Promise<{ response: Response; body: string }> {
    const response = await fetch(new URL(url, stack.appUrl), {
      method: "POST",
      headers: {
        origin: stack.appUrl,
        cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; "),
        ...additionalHeaders,
      },
      body: form,
      redirect: "manual",
    });
    this.store(response);
    return { response, body: await response.text() };
  }

  private store(response: Response): void {
    for (const header of response.headers.getSetCookie()) {
      this.setCookieHeaders.push(header);
      const [pair, ...attributes] = header.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      const expired = attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute) || /^\s*expires=thu, 01 jan 1970/i.test(attribute));
      if (!value || expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
}

const sessionCount = async () => Number((await stack.db.admin.query("SELECT count(*) FROM app.auth_sessions")).rows[0].count);

function decodeAttribute(value: string): string {
  const named: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (_, entity: string) => {
    if (entity.startsWith("#")) return String.fromCodePoint(parseInt(entity.slice(entity[1]?.toLowerCase() === "x" ? 2 : 1), entity[1]?.toLowerCase() === "x" ? 16 : 10));
    return named[entity.toLowerCase()];
  });
}

/** Read action metadata from the actual page, never hard-code a generated action id. */
function nativeForm(html: string, inputId: string, values: Record<string, string>): FormData {
  const form = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].map(([markup]) => markup).find((markup) => markup.includes(`id="${inputId}"`));
  assert.ok(form, `the form with #${inputId} is rendered`);
  const data = new FormData();
  for (const [input] of form.matchAll(/<input\b[^>]*>/gi)) {
    const attributes = Object.fromEntries([...input.matchAll(/([\w$:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, decodeAttribute(value)]));
    if (attributes.type === "hidden" && attributes.name) data.append(attributes.name, attributes.value ?? "");
  }
  assert.ok([...data.keys()].some((key) => key.startsWith("$ACTION_")), "native action metadata is rendered");
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

const organizationForm = (html: string, name: string) => nativeForm(html, "organization-name", { name });

/** The compiled id of a Server Action from a route that has already been rendered. */
async function compiledActionId(exportedName: string): Promise<string> {
  const manifest = JSON.parse(await readFile(new URL("../../.next/dev/server/server-reference-manifest.json", import.meta.url), "utf8")) as { node: Record<string, { exportedName: string }> };
  const actionId = Object.entries(manifest.node).find(([, action]) => action.exportedName === exportedName)?.[0];
  assert.ok(actionId, `${exportedName} was compiled from the rendered route`);
  return actionId;
}

const userIdFor = async (subject: string) => (await stack.db.admin.query("SELECT id FROM app.users WHERE auth_subject = $1", [subject])).rows[0].id as string;

function assertBlocked(response: Response, expectedStatus: 429 | 503): void {
  assert.equal(response.status, expectedStatus);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  const retryAfter = Number(response.headers.get("retry-after"));
  assert.ok(Number.isInteger(retryAfter) && retryAfter > 0, "Retry-After is a positive number of seconds");
  assert.match(response.headers.get("x-request-id") ?? "", /^[0-9a-f-]{36}$/i);
}

test("signed-out visitors see the sign-in page, not account data", async () => {
  const browser = new Browser();
  const { response, body } = await browser.get("/account/");
  assert.equal(response.status, 200);
  assert.match(body, /Prijavite se/);
  assert.doesNotMatch(body, /Vaš nalog/);
});

test("workspace writes require MFA and current membership through the actual Server Action", async () => {
  const verified = new Browser();
  await verified.get("/auth/login?returnTo=/account/");
  const userId = (await stack.db.admin.query("SELECT id FROM app.users WHERE auth_subject = 'mock|ana'")).rows[0].id as string;
  const organizationId = await createOrganization(stack.db.appPool, userId, "MFA regression organization");
  const path = `/org/${organizationId}/knowledge/`;
  assert.equal((await verified.get(path)).response.status, 200);

  // Discover the current compiled action reference; never persist generated IDs.
  const manifest = JSON.parse(await readFile(new URL("../../.next/dev/server/server-reference-manifest.json", import.meta.url), "utf8")) as { node: Record<string, { exportedName: string }> };
  const actionId = Object.entries(manifest.node).find(([, action]) => action.exportedName === "saveWorkspaceAction")?.[0];
  assert.ok(actionId, "the workspace save action was compiled from the rendered route");
  const draft = createEmptyDraft();
  draft.business.name = "Verified edit";
  async function save(browser: Browser, revision: number) {
    const response = await fetch(`${stack.appUrl}${path}`, {
      method: "POST", redirect: "manual",
      headers: { origin: stack.appUrl, "next-action": actionId!, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
      body: JSON.stringify([organizationId, draft, revision]),
    });
    return { response, body: await response.text() };
  }
  const admitted = await save(verified, 0);
  assert.equal(admitted.response.status, 200);
  assert.match(admitted.body, /"status":"saved"/);

  stack.user.mfa = false;
  try {
    const withoutMfa = new Browser();
    await withoutMfa.get("/auth/login?returnTo=/account/");
    const page = await withoutMfa.get(path);
    assert.match(page.body, /Potvrdite prijavu za izmene/);
    assert.match(page.body, /Dvofaktorska potvrda/);
    draft.business.name = "Unauthorized edit";
    const denied = await save(withoutMfa, 1);
    assert.match(denied.body, /"status":"forbidden"/);
    const stored = await stack.db.admin.query("SELECT revision, config->'business'->>'name' AS name FROM app.assistant_configs WHERE organization_id = $1", [organizationId]);
    assert.deepEqual(stored.rows, [{ revision: 1, name: "Verified edit" }]);
  } finally {
    stack.user.mfa = true;
  }

  await stack.db.admin.query("DELETE FROM app.memberships WHERE organization_id = $1 AND user_id = $2", [organizationId, userId]);
  const removed = await save(verified, 1);
  assert.match(removed.body, /"status":"forbidden"/);
  assert.equal((await stack.db.admin.query("SELECT revision FROM app.assistant_configs WHERE organization_id = $1", [organizationId])).rows[0].revision, 1);
});

test("sign-in creates the user, an encrypted server-side session, and an HttpOnly cookie", async () => {
  const browser = new Browser();
  const { url, body, response } = await browser.get("/auth/login?returnTo=/account/");
  assert.equal(response.status, 200);
  assert.equal(new URL(url).pathname, "/account/");
  assert.match(body, /Vaš nalog/);
  assert.match(body, /Ana Test/);
  assert.match(body, /Email potvrđen/);
  assert.match(body, /Ova prijava: sa dvofaktorskom potvrdom/);

  const sessionHeader = browser.setCookieHeaders.find((header) => header.startsWith("__session="));
  assert.ok(sessionHeader, "session cookie set");
  assert.match(sessionHeader, /HttpOnly/i);
  assert.match(sessionHeader, /SameSite=Lax/i);

  const users = await stack.db.admin.query("SELECT email, display_name FROM app.users WHERE auth_subject = 'mock|ana'");
  assert.deepEqual(users.rows, [{ email: "ana@example.test", display_name: "Ana Test" }]);
  assert.equal(await sessionCount(), 1);

  const cookieValue = browser.cookies.get("__session")!;
  const payloads = await stack.db.admin.query("SELECT encode(payload, 'escape') AS raw, encode(id_hash, 'hex') AS id FROM app.auth_sessions");
  assert.ok(!payloads.rows[0].raw.includes("ana@example.test"), "session payload is encrypted");
  assert.ok(!payloads.rows[0].raw.includes(cookieValue) && !cookieValue.includes(payloads.rows[0].id), "neither the cookie nor the id appears in the table");

  // A second visit reuses the same server-side session.
  const again = await browser.get("/account/");
  assert.match(again.body, /Vaš nalog/);
  assert.equal(await sessionCount(), 1);
});

test("a forged or altered session cookie is treated as signed out", async () => {
  const browser = new Browser();
  await browser.get("/auth/login?returnTo=/account/");
  const real = browser.cookies.get("__session")!;
  browser.cookies.set("__session", `${real.slice(0, -4)}AAAA`);
  const { body } = await browser.get("/account/");
  assert.match(body, /Prijavite se/);
});

test("logout deletes the server-side session", async () => {
  const before = await sessionCount();
  const browser = new Browser();
  await browser.get("/auth/login?returnTo=/account/");
  assert.equal(await sessionCount(), before + 1);
  const cookie = browser.cookies.get("__session")!;

  await browser.get("/auth/logout");
  assert.equal(await sessionCount(), before);
  assert.equal(browser.cookies.get("__session"), undefined);

  // Replaying the old cookie no longer works: the session is gone on the server.
  browser.cookies.set("__session", cookie);
  const { body } = await browser.get("/account/");
  assert.match(body, /Prijavite se/);
});

test("without MFA the account page asks for a step-up before creating organizations", async () => {
  stack.user.mfa = false;
  try {
    const browser = new Browser();
    const { body } = await browser.get("/auth/login?returnTo=/account/");
    assert.match(body, /Ova prijava: bez dvofaktorske potvrde/);
    assert.match(body, /potrebna je prijava sa dvofaktorskom potvrdom/);
    assert.match(body, /acr_values=http%3A%2F%2Fschemas\.openid\.net%2Fpape%2Fpolicies%2F2007%2F06%2Fmulti-factor/);
  } finally {
    stack.user.mfa = true;
  }
});

test("the workspace step-up link signs in again with MFA and returns to the organization with editing restored", async () => {
  stack.user.mfa = false;
  try {
    const browser = new Browser();
    await browser.get("/auth/login?returnTo=/account/");
    const userId = (await stack.db.admin.query("SELECT id FROM app.users WHERE auth_subject = 'mock|ana'")).rows[0].id as string;
    const organizationId = await createOrganization(stack.db.appPool, userId, "Step-up regression organization");
    const home = `/org/${organizationId}/`;

    // Without MFA: notice with a step-up link back to this organization, and no team controls that would fail.
    const before = await browser.get(home);
    assert.match(before.body, /Potvrdite prijavu za izmene/);
    const link = before.body.match(/href="(\/auth\/login\?acr_values=[^"]+)"/)?.[1];
    assert.ok(link, "step-up link rendered");
    const stepUp = decodeAttribute(link);
    assert.equal(new URL(stepUp, stack.appUrl).searchParams.get("returnTo"), home);
    assert.equal(new URL(stepUp, stack.appUrl).searchParams.get("max_age"), "0");
    assert.doesNotMatch((await browser.get(`${home}team/`)).body, /Pošalji poziv/);

    // The provider now authenticates with MFA; the callback validates auth_time for max_age=0.
    stack.user.mfa = true;
    const after = await browser.get(stepUp);
    assert.equal(after.response.status, 200);
    assert.equal(new URL(after.url).pathname, home);
    assert.doesNotMatch(after.body, /Potvrdite prijavu za izmene/);
    assert.match((await browser.get(`${home}team/`)).body, /Pošalji poziv/);
  } finally {
    stack.user.mfa = true;
  }
});

test("returnTo cannot send the user to another site", async () => {
  const browser = new Browser();
  const { url } = await browser.get("/auth/login?returnTo=https://evil.example/steal");
  assert.equal(new URL(url).origin, new URL(stack.appUrl).origin);
});

test("the home page's sign-in leads to the entry page, which sends signed-out visitors to sign in", async () => {
  // On wide screens, in the phone menu and in the footer.
  const home = await new Browser().get("/");
  assert.match(home.body, /class="header-login" href="\/app\/"/);
  assert.match(home.body, /class="nav-login" href="\/app\/"/);
  assert.match(home.body, /<a href="\/app\/">Prijava<\/a>/);
  const signedOut = await fetch(new URL("/app/", stack.appUrl), { redirect: "manual" });
  assert.equal(signedOut.status, 307);
  const location = new URL(signedOut.headers.get("location")!, stack.appUrl);
  assert.equal(location.pathname, "/auth/login");
  assert.equal(location.searchParams.get("returnTo"), "/app/");
});

test("after sign-in a person without a firm is asked to create one, never shown the demo", async () => {
  const browser = new Browser();
  // No returnTo, and an attempt to leave the site: both land on the entry page.
  for (const login of ["/auth/login?login_hint=nova@example.test", "/auth/login?login_hint=nova@example.test&returnTo=https://evil.example/steal"]) {
    const { url, body, response } = await browser.get(login);
    assert.equal(response.status, 200);
    assert.equal(new URL(url).pathname, "/app/");
    assert.match(body, /Dobro došli, Nova Test/);
    assert.match(body, /id="organization-name"/);
    assert.doesNotMatch(body, /Primer podataka/);
  }
});

test("one firm opens directly; with several the one last opened here opens, otherwise the person chooses", async () => {
  const browser = new Browser();
  await browser.get("/auth/login?login_hint=vesna@example.test");
  const userId = await userIdFor("mock|vesna");
  const first = await createOrganization(stack.db.appPool, userId, "Vesnin salon");
  const single = await browser.get("/app/");
  assert.equal(new URL(single.url).pathname, `/org/${first}/`);
  assert.match(single.body, /Vesnin salon/);
  assert.match(single.body, /Podaci firme/);

  // Someone else's firm never appears, not even through a forged cookie.
  const anaId = await provisionUser(stack.db.appPool, { subject: "mock|ana", email: "ana@example.test", displayName: "Ana Test" });
  const foreign = await createOrganization(stack.db.appPool, anaId, "Anina tajna firma");
  const second = await createOrganization(stack.db.appPool, userId, "Vesnina klinika");
  const choice = await browser.get("/app/");
  assert.equal(new URL(choice.url).pathname, "/app/");
  assert.match(choice.body, /Izaberite firmu/);
  assert.match(choice.body, new RegExp(`href="/org/${first}/"`));
  assert.match(choice.body, new RegExp(`href="/org/${second}/"`));
  for (const remembered of [foreign, "not-an-id"]) {
    browser.cookies.set("aisistent_last_org", remembered);
    const page = await browser.get("/app/");
    assert.equal(new URL(page.url).pathname, "/app/");
    assert.doesNotMatch(page.body, /Anina tajna firma/);
  }
  browser.cookies.set("aisistent_last_org", second);
  const remembered = await browser.get("/app/");
  assert.equal(new URL(remembered.url).pathname, `/org/${second}/`);

  // The workspace menu switches between the person's own firms and signs out.
  assert.match(remembered.body, /Vaše firme/);
  assert.match(remembered.body, new RegExp(`href="/org/${first}/"[^>]*>.*?Vesnin salon`));
  assert.match(remembered.body, new RegExp(`href="/org/${second}/"[^>]*aria-current="true"`));
  assert.match(remembered.body, /href="\/auth\/logout"/);
  assert.doesNotMatch(remembered.body, /Anina tajna firma/);

  // Signing out forgets the firm on this device.
  await browser.get("/auth/logout");
  assert.ok(browser.setCookieHeaders.some((header) => /^aisistent_last_org=;.*Max-Age=0/i.test(header)), "logout clears the remembered firm");
  assert.equal(browser.cookies.get("aisistent_last_org"), undefined);
});

test("the client-side access token endpoint is disabled", async () => {
  const browser = new Browser();
  await browser.get("/auth/login?returnTo=/account/");
  const { response } = await browser.get("/auth/access-token");
  assert.notEqual(response.status, 200);
});

test("auth admission returns 429 and cannot be bypassed by prefetch or untrusted forwarding headers", async () => {
  const admitted = await fetch(`${stack.appUrl}/auth/login/`, { redirect: "manual" });
  assert.ok(admitted.status >= 300 && admitted.status < 400);
  const seeded = await stack.db.admin.query("UPDATE app.rate_limit_buckets SET request_count = $1, expires_at = now() + interval '5 minutes' RETURNING bucket_key", [RATE_POLICIES["auth.login"].limit]);
  assert.equal(seeded.rowCount, 1);

  const headerVariants: Record<string, string>[] = [{}, { "next-router-prefetch": "1", purpose: "prefetch" }, { "x-forwarded-for": "198.51.100.1" }, { "x-forwarded-for": "203.0.113.2" }];
  for (const headers of headerVariants) {
    const response = await fetch(`${stack.appUrl}/auth/login/?returnTo=/account/`, { headers, redirect: "manual" });
    assertBlocked(response, 429);
    assert.match(await response.text(), /Previše zahteva/);
  }
  const counters = await stack.db.admin.query("SELECT request_count FROM app.rate_limit_buckets");
  assert.deepEqual(counters.rows, [{ request_count: RATE_POLICIES["auth.login"].limit }], "spoofed IPs did not create a new bucket");

  // A full login bucket must not prevent an in-flight callback or a logout.
  for (const path of ["/auth/callback/", "/auth/logout/"]) {
    const response = await fetch(`${stack.appUrl}${path}`, { redirect: "manual" });
    assert.notEqual(response.status, 429);
    assert.notEqual(response.status, 503);
  }
  const scopes = await stack.db.admin.query("SELECT request_count FROM app.rate_limit_buckets ORDER BY request_count");
  assert.deepEqual(scopes.rows, [{ request_count: 1 }, { request_count: 1 }, { request_count: RATE_POLICIES["auth.login"].limit }]);
});

test("auth admission fails closed with 503 when its database function is unavailable", async () => {
  await stack.db.admin.query("REVOKE EXECUTE ON FUNCTION app.consume_rate_limit(bytea, integer, integer) FROM aisistent_runtime");
  try {
    const response = await fetch(`${stack.appUrl}/auth/login/`, { redirect: "manual" });
    assertBlocked(response, 503);
    assert.equal(response.headers.get("retry-after"), "30");
    assert.match(await response.text(), /Usluga trenutno nije dostupna/);
    assert.equal(response.headers.get("location"), null, "failed admission does not reach the identity provider");
  } finally {
    await stack.db.admin.query("GRANT EXECUTE ON FUNCTION app.consume_rate_limit(bytea, integer, integer) TO aisistent_runtime");
  }
  const recovered = await fetch(`${stack.appUrl}/auth/login/`, { redirect: "manual" });
  assert.ok(recovered.status >= 300 && recovered.status < 400, "admission recovers after the database capability is restored");
});

test("native Server Action forms consume the request budget without a Next-Action header", async () => {
  const browser = new Browser();
  const page = await browser.get("/auth/login?returnTo=/account/");
  await stack.db.admin.query("DELETE FROM app.rate_limit_buckets");
  const first = await browser.post("/account/", organizationForm(page.body, "x"));
  assert.equal(first.response.status, 200);
  assert.match(first.body, /Naziv firme mora imati od 2 do 60 znakova/);
  const requestBucket = await stack.db.admin.query("UPDATE app.rate_limit_buckets SET request_count = $1, expires_at = now() + interval '5 minutes' WHERE expires_at < now() + interval '2 minutes' RETURNING bucket_key", [RATE_POLICIES["action.ip"].limit]);
  assert.equal(requestBucket.rowCount, 1, "native POST created the short request bucket");
  const blocked = await browser.post("/account/", organizationForm(page.body, "Blocked organization"), { "next-router-prefetch": "1", purpose: "prefetch", "x-forwarded-for": "198.51.100.5" });
  assertBlocked(blocked.response, 429);
});

test("organization creation budgets use the verified user across sessions and isolate other users", async () => {
  const firstSession = new Browser();
  const secondSession = new Browser();
  const otherUser = new Browser();
  const firstPage = await firstSession.get("/auth/login?returnTo=/account/");
  const secondPage = await secondSession.get("/auth/login?returnTo=/account/");
  const otherPage = await otherUser.get("/auth/login?returnTo=/account/&login_hint=marko@example.test");
  await stack.db.admin.query("DELETE FROM app.rate_limit_buckets");

  const first = await firstSession.post("/account/", organizationForm(firstPage.body, "x"));
  assert.match(first.body, /Naziv firme mora imati od 2 do 60 znakova/);
  const userBucket = await stack.db.admin.query("UPDATE app.rate_limit_buckets SET request_count = $1 WHERE expires_at > now() + interval '5 minutes' RETURNING bucket_key", [RATE_POLICIES["organization.create"].limit]);
  assert.equal(userBucket.rowCount, 1);

  const before = Number((await stack.db.admin.query("SELECT count(*) FROM app.organizations")).rows[0].count);
  const denied = await secondSession.post("/account/", organizationForm(secondPage.body, "Blocked organization"));
  assert.equal(denied.response.status, 200);
  assert.match(denied.body, /Previše zahteva/);
  assert.equal(Number((await stack.db.admin.query("SELECT count(*) FROM app.organizations")).rows[0].count), before, "a second session cannot reset the user budget");

  const admitted = await otherUser.post("/account/", organizationForm(otherPage.body, "Marko test organization"));
  assert.equal(admitted.response.status, 303);
  assert.match(admitted.response.headers.get("location") ?? "", /^\/org\/[0-9a-f-]+\/onboarding\/?$/i);
  assert.equal(Number((await stack.db.admin.query("SELECT count(*) FROM app.organizations")).rows[0].count), before + 1, "another verified user has an independent action budget");
});

test("invitation acceptance requires the current session's verified matching email, not just a verified database profile", async () => {
  const ownerId = await provisionUser(stack.db.appPool, { subject: "mock|invitation-owner", email: "owner@example.test", displayName: "Invitation Owner" });
  const organizationId = await createOrganization(stack.db.appPool, ownerId, "Invitation HTTP regression");
  const invitation = await withOrganization(stack.db.appPool, { userId: ownerId, organizationId }, (client) => createInvitation(client, { email: "ana@example.test", role: "member" }));
  const path = `/invite/${invitation.token}/`;
  const unverified = new Browser();
  stack.user.emailVerified = false;
  try {
    await unverified.get("/auth/login?returnTo=/account/");
  } finally {
    stack.user.emailVerified = true;
  }
  // The same address, not yet confirmed, is told to confirm it and not that it is another account.
  const waiting = await unverified.get(path);
  assert.match(waiting.body, /Potvrdite email adresu/);
  assert.ok(waiting.body.includes(`/auth/login?returnTo=${encodeURIComponent(path)}`), "the notice offers to sign in again and come back");
  assert.doesNotMatch(waiting.body, /Prijavljeni ste drugim nalogom|Prihvati poziv/);
  // Once the address is confirmed, signing in again from that notice brings the accept button.
  const confirmed = new Browser();
  stack.user.emailVerified = false;
  try {
    await confirmed.get("/auth/login?returnTo=/account/");
  } finally {
    stack.user.emailVerified = true;
  }
  await confirmed.get(`/auth/login?returnTo=${encodeURIComponent(path)}`);
  assert.match((await confirmed.get(path)).body, /Prihvati poziv/);
  // A newer verified session updates the shared profile, but the earlier
  // unverified session must not inherit its proof of email ownership.
  const verified = new Browser();
  await verified.get("/auth/login?returnTo=/account/");
  const page = await verified.get(path);
  assert.match(page.body, /Prihvati poziv/);
  const manifest = JSON.parse(await readFile(new URL("../../.next/dev/server/server-reference-manifest.json", import.meta.url), "utf8")) as { node: Record<string, { exportedName: string }> };
  const actionId = Object.entries(manifest.node).find(([, action]) => action.exportedName === "acceptInvitationAction")?.[0];
  assert.ok(actionId, "the invitation page provides the current compiled action reference");
  const inviteeId = (await stack.db.admin.query("SELECT id FROM app.users WHERE auth_subject = 'mock|ana' AND email = 'ana@example.test'")).rows[0].id as string;

  async function accept(browser: Browser) {
    const response = await fetch(`${stack.appUrl}${path}`, {
      method: "POST", redirect: "manual",
      headers: { origin: stack.appUrl, "next-action": actionId!, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
      body: JSON.stringify([invitation.token, { error: null }]),
    });
    return { response, body: await response.text() };
  }
  assert.match((await accept(new Browser())).body, /Prijavite se da biste prihvatili poziv/);
  assert.match((await accept(unverified)).body, /Potvrdite email adresu pre nego što prihvatite poziv/);
  const wrongUser = new Browser();
  await wrongUser.get("/auth/login?returnTo=/account/&login_hint=wrong-invitee@example.test");
  assert.match((await wrongUser.get(path)).body, /Prijavljeni ste drugim nalogom/);
  assert.match((await accept(wrongUser)).body, /Poziv glasi na drugu email adresu/);
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.memberships WHERE organization_id = $1 AND user_id <> $2", [organizationId, ownerId])).rowCount, 0);
  assert.equal((await stack.db.admin.query("SELECT accepted_at FROM app.invitations WHERE id = $1", [invitation.id])).rows[0].accepted_at, null);

  const accepted = await accept(verified);
  // Next may stream the redirect with 200; the redirect header and persisted
  // membership are the authoritative completion signals for this action.
  assert.ok([200, 303].includes(accepted.response.status));
  assert.match(accepted.response.headers.get("x-action-redirect") ?? "", new RegExp(`/org/${organizationId}/`));
  assert.deepEqual((await stack.db.admin.query("SELECT role FROM app.memberships WHERE organization_id = $1 AND user_id = $2", [organizationId, inviteeId])).rows, [{ role: "member" }]);
  assert.ok((await stack.db.admin.query("SELECT accepted_at FROM app.invitations WHERE id = $1", [invitation.id])).rows[0].accepted_at);
});

test("an owner's invitation is emailed once with a working link, and a failed send still leaves the link", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/&login_hint=email-owner@example.test");
  const ownerId = await userIdFor("mock|email-owner");
  const organizationId = await createOrganization(stack.db.appPool, ownerId, "Pozivi Email Regression");
  const path = `/org/${organizationId}/team/`;
  const page = await owner.get(path);
  assert.match(page.body, /Pošalji poziv/);
  assert.doesNotMatch(page.body, /Napravi poziv/);
  const invite = (email: string) => owner.post(path, nativeForm(page.body, "invite-email", { email, role: "admin" }));
  const openInvitations = async (email: string) => Number((await stack.db.admin.query("SELECT count(*) FROM app.invitations WHERE organization_id = $1 AND email = $2 AND revoked_at IS NULL", [organizationId, email])).rows[0].count);
  sentEmails.length = 0;

  const sent = await invite("email-invitee@example.test");
  assert.match(sent.body, /Poziv je poslat na email-invitee@example.test/);
  assert.equal(sentEmails.length, 1, "exactly one email");
  const [email] = sentEmails;
  assert.equal(email.token, TEST_EMAIL_TOKEN);
  assert.equal(email.body.from, "aisistent <pozivi@example.test>");
  assert.deepEqual(email.body.to, ["email-invitee@example.test"]);
  assert.match(email.body.subject, /Pozivi Email Regression/);
  assert.match(email.body.text, /kao administrator/);
  assert.deepEqual(email.body.settings, { track_opens: false, track_clicks: false });
  const link = email.body.text.match(/http\S+\/invite\/[\w-]+\//)?.[0];
  assert.ok(link, "the email contains the link");
  assert.ok(link.startsWith(`${stack.appUrl}/invite/`), "the link uses the configured address");
  assert.ok(email.body.html.includes(`href="${link}"`));

  const invitee = new Browser();
  await invitee.get("/auth/login?returnTo=/account/&login_hint=email-invitee@example.test");
  const opened = await invitee.get(link);
  assert.match(opened.body, /Prihvati poziv/);
  assert.match(opened.body, /Pozivi Email Regression/);

  // A request under another host name must not change the address in the email.
  sentEmails.length = 0;
  const alias = stack.appUrl.replace("127.0.0.1", "localhost");
  const viaAlias = await owner.post(`${alias}${path}`, nativeForm(page.body, "invite-email", { email: "host-check@example.test", role: "member" }), { origin: alias });
  assert.match(viaAlias.body, /Poziv je poslat na host-check@example.test/);
  assert.equal(sentEmails.length, 1);
  assert.ok(sentEmails[0].body.text.includes(`${stack.appUrl}/invite/`));
  assert.ok(!sentEmails[0].body.text.includes("localhost"));

  // The provider refuses: the invitation exists and the owner gets the link.
  emailStatus = 500;
  try {
    const failed = await invite("email-failed@example.test");
    assert.match(failed.body, /Poziv za email-failed@example.test je napravljen, ali email nije poslat/);
    assert.ok(failed.body.includes(`${stack.appUrl}/invite/`), "the server renders the whole link, so the page matches when it hydrates");
    assert.equal(await openInvitations("email-failed@example.test"), 1);
  } finally {
    emailStatus = 202;
  }

  // Over the hourly budget: still an invitation and a link, but no email.
  const budget = await stack.db.admin.query("UPDATE app.rate_limit_buckets SET request_count = $1 WHERE expires_at > now() + interval '5 minutes' RETURNING bucket_key", [RATE_POLICIES["invitation.email"].limit]);
  assert.equal(budget.rowCount, 1, "only the hourly email budget is that long");
  sentEmails.length = 0;
  const limited = await invite("email-limited@example.test");
  assert.match(limited.body, /Dostignuto je ograničenje slanja/);
  assert.equal(sentEmails.length, 0);
  assert.equal(await openInvitations("email-limited@example.test"), 1);
});

test("a member cannot make the server send an invitation email", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/&login_hint=email-boss@example.test");
  const organizationId = await createOrganization(stack.db.appPool, await userIdFor("mock|email-boss"), "Pozivi Member Regression");
  const path = `/org/${organizationId}/team/`;
  const page = await owner.get(path);
  const member = new Browser();
  await member.get("/auth/login?returnTo=/account/&login_hint=email-member@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|email-member")]);
  assert.doesNotMatch((await member.get(path)).body, /id="invite-email"/);
  sentEmails.length = 0;
  const refused = await member.post(path, nativeForm(page.body, "invite-email", { email: "spam@example.test", role: "member" }));
  assert.match(refused.body, /Samo vlasnik firme može da menja tim/);
  assert.equal(sentEmails.length, 0);
});

test("only an owner with MFA downloads the organization export, and only from this site", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const anaId = await userIdFor("mock|ana");
  const organizationId = await createOrganization(stack.db.appPool, anaId, "Export HTTP regression");
  await withOrganization(stack.db.appPool, { userId: anaId, organizationId }, (client) => addKnowledge(client, { question: "Izvozno pitanje", answer: "Izvozni odgovor" }));
  const path = `/org/${organizationId}/export/`;

  const download = await owner.get(path);
  assert.equal(download.response.status, 200);
  assert.match(download.response.headers.get("content-type") ?? "", /^application\/json/);
  assert.match(download.response.headers.get("content-disposition") ?? "", /^attachment; filename="aisistent-podaci-firme-\d{4}-\d{2}-\d{2}\.json"$/);
  assert.match(download.response.headers.get("cache-control") ?? "", /no-store/);
  const document = JSON.parse(download.body) as { format: string; organization: { name: string }; knowledge: Array<{ question: string }> };
  assert.equal(document.format, "aisistent.organization-export");
  assert.equal(document.organization.name, "Export HTTP regression");
  assert.deepEqual(document.knowledge.map(({ question }) => question), ["Izvozno pitanje"]);

  const crossSite = await fetch(`${stack.appUrl}${path}`, { redirect: "manual", headers: { "sec-fetch-site": "cross-site", cookie: [...owner.cookies].map(([name, value]) => `${name}=${value}`).join("; ") } });
  assert.equal(crossSite.status, 403);

  const member = new Browser();
  await member.get("/auth/login?returnTo=/account/&login_hint=export-member@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'admin')", [organizationId, await userIdFor("mock|export-member")]);
  assert.equal((await member.get(path)).response.status, 403, "admins cannot export");
  const stranger = new Browser();
  await stranger.get("/auth/login?returnTo=/account/&login_hint=export-stranger@example.test");
  assert.equal((await stranger.get(path)).response.status, 404);
  assert.equal((await new Browser().get(path)).response.status, 401);

  stack.user.mfa = false;
  try {
    const withoutMfa = new Browser();
    await withoutMfa.get("/auth/login?returnTo=/account/");
    const refused = await withoutMfa.get(path);
    assert.equal(refused.response.status, 403);
    assert.match(refused.body, /dvofaktorskom potvrdom/);
  } finally {
    stack.user.mfa = true;
  }
  const { rows } = await stack.db.admin.query("SELECT actor_user_id FROM app.audit_events WHERE organization_id = $1 AND action = 'organization.export'", [organizationId]);
  assert.deepEqual(rows, [{ actor_user_id: anaId }], "only the successful export is recorded");
});

test("deleting an organization through the native form needs MFA and the exact name", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const anaId = await userIdFor("mock|ana");
  const organizationId = await createOrganization(stack.db.appPool, anaId, "Delete HTTP regression");
  const colleague = await provisionUser(stack.db.appPool, { subject: "mock|delete-colleague", email: "delete-colleague@example.test", displayName: "Colleague" });
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, colleague]);
  const path = `/org/${organizationId}/settings/`;
  const page = await owner.get(path);
  assert.match(page.body, /Trajno obriši firmu/);
  const exists = async () => (await stack.db.admin.query("SELECT 1 FROM app.organizations WHERE id = $1", [organizationId])).rowCount === 1;

  const wrongName = await owner.post(path, nativeForm(page.body, "confirm-name", { confirmName: "Pogrešan naziv" }));
  assert.equal(wrongName.response.status, 200);
  assert.match(wrongName.body, /Naziv se ne poklapa/);
  assert.ok(await exists());

  stack.user.mfa = false;
  try {
    const withoutMfa = new Browser();
    await withoutMfa.get("/auth/login?returnTo=/account/");
    const view = await withoutMfa.get(path);
    assert.match(view.body, /Brisanje je dostupno posle dvofaktorske potvrde/);
    assert.doesNotMatch(view.body, /id="confirm-name"/);
    const refused = await withoutMfa.post(path, nativeForm(page.body, "confirm-name", { confirmName: "Delete HTTP regression" }));
    assert.match(refused.body, /Za brisanje firme potrebna je prijava sa dvofaktorskom potvrdom/);
    assert.ok(await exists());
  } finally {
    stack.user.mfa = true;
  }

  const deleted = await owner.post(path, nativeForm(page.body, "confirm-name", { confirmName: "Delete HTTP regression" }));
  assert.equal(deleted.response.status, 303);
  assert.equal(deleted.response.headers.get("location"), "/account/?status=organization-deleted");
  assert.ok(!(await exists()));
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.memberships WHERE organization_id = $1", [organizationId])).rowCount, 0);
  assert.deepEqual((await stack.db.admin.query("SELECT actor_user_id FROM app.audit_events WHERE action = 'organization.delete' AND target = $1", [organizationId])).rows, [{ actor_user_id: anaId }]);
  assert.equal((await owner.get(`/org/${organizationId}/`)).response.status, 404);
  assert.match((await owner.get("/account/?status=organization-deleted")).body, /Firma i njeni podaci su trajno obrisani/);
});

test("a member leaves through the Server Action, and the last owner is refused", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const anaId = await userIdFor("mock|ana");
  const organizationId = await createOrganization(stack.db.appPool, anaId, "Leave HTTP regression");
  const member = new Browser();
  await member.get("/auth/login?returnTo=/account/&login_hint=leaver@example.test");
  const leaverId = await userIdFor("mock|leaver");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, leaverId]);
  const path = `/org/${organizationId}/settings/`;
  assert.match((await member.get(path)).body, /Napusti firmu/);
  assert.match((await owner.get(path)).body, /Vi ste jedini vlasnik/);
  const actionId = await compiledActionId("leaveOrganizationAction");

  async function leave(browser: Browser) {
    const response = await fetch(`${stack.appUrl}${path}`, {
      method: "POST", redirect: "manual",
      headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
      body: JSON.stringify([organizationId]),
    });
    return { response, body: await response.text() };
  }
  assert.match((await leave(owner)).body, /Vi ste jedini vlasnik/);
  assert.equal((await stack.db.admin.query("SELECT role FROM app.memberships WHERE organization_id = $1 AND user_id = $2", [organizationId, anaId])).rows[0].role, "owner");

  const left = await leave(member);
  assert.match(left.response.headers.get("x-action-redirect") ?? "", /\/account\/\?status=left/);
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.memberships WHERE organization_id = $1 AND user_id = $2", [organizationId, leaverId])).rowCount, 0);
  assert.equal((await member.get(path)).response.status, 404);
});

test("signing out everywhere ends every session of that user and no one else's", async () => {
  const laptop = new Browser();
  const phone = new Browser();
  const otherUser = new Browser();
  await laptop.get("/auth/login?returnTo=/account/");
  await phone.get("/auth/login?returnTo=/account/");
  await otherUser.get("/auth/login?returnTo=/account/&login_hint=sessions-other@example.test");
  const page = await laptop.get("/account/");
  assert.match(page.body, /Aktivnih prijava: 2/);
  assert.match(page.body, /Odjavi me sa svih uređaja/);
  const actionId = await compiledActionId("signOutEverywhereAction");

  const response = await fetch(`${stack.appUrl}/account/`, {
    method: "POST", redirect: "manual",
    headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...laptop.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
    body: JSON.stringify([{ error: null, done: false }]),
  });
  assert.match(await response.text(), /"done":true/);
  const sessionsFor = async (subject: string) => Number((await stack.db.admin.query("SELECT count(*) FROM app.auth_sessions WHERE subject = $1", [subject])).rows[0].count);
  assert.equal(await sessionsFor("mock|ana"), 0);
  assert.match((await phone.get("/account/")).body, /Prijavite se/, "the other device is signed out on its next request");
  assert.match((await laptop.get("/account/")).body, /Prijavite se/);
  assert.equal(await sessionsFor("mock|sessions-other"), 1);
  assert.match((await otherUser.get("/account/")).body, /Vaš nalog/);
  const { rows } = await stack.db.admin.query("SELECT target FROM app.audit_events WHERE action = 'auth.sessions_end' AND actor_user_id = $1", [await userIdFor("mock|ana")]);
  assert.deepEqual(rows, [{ target: "2" }]);
});

test("deleting the account needs MFA and the repeated address, ends every session, and removes the sign-in identity", async () => {
  const subject = "mock|odlazi";
  const signIn = "/auth/login?returnTo=/account/&login_hint=odlazi@example.test";
  const laptop = new Browser();
  const phone = new Browser();
  await laptop.get(signIn);
  await phone.get(signIn);
  const userId = await userIdFor(subject);
  const exists = async () => (await stack.db.admin.query("SELECT 1 FROM app.users WHERE id = $1", [userId])).rowCount === 1;
  const page = await laptop.get("/account/");
  assert.match(page.body, /Za potvrdu upišite: (<!-- -->)?odlazi@example\.test/);
  assert.match(page.body, /Briše se i vaša prijava kod servisa Auth0/);

  // The only owner is told which firm holds the account back, and the server refuses the form too.
  const organizationId = await createOrganization(stack.db.appPool, userId, "Firma koja ostaje");
  const blocked = await laptop.get("/account/");
  assert.match(blocked.body, /jer ste jedini vlasnik/);
  assert.ok(blocked.body.includes(`href="/org/${organizationId}/team/"`));
  assert.doesNotMatch(blocked.body, /id="confirm-account"/);
  const refused = await laptop.post("/account/", nativeForm(page.body, "confirm-account", { confirmation: "odlazi@example.test" }));
  assert.match(refused.body, /Jedini ste vlasnik bar jedne firme/);
  assert.ok(await exists());
  const colleague = await provisionUser(stack.db.appPool, { subject: "mock|account-colleague", email: "account-colleague@example.test", displayName: "Colleague" });
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'owner')", [organizationId, colleague]);

  const wrong = await laptop.post("/account/", nativeForm(page.body, "confirm-account", { confirmation: "ana@example.test" }));
  assert.match(wrong.body, /Potvrda se ne poklapa/);
  assert.ok(await exists());

  stack.user.mfa = false;
  try {
    const withoutMfa = new Browser();
    await withoutMfa.get(signIn);
    const view = await withoutMfa.get("/account/");
    assert.match(view.body, /Za brisanje naloga potrebna je prijava sa dvofaktorskom potvrdom/);
    assert.doesNotMatch(view.body, /id="confirm-account"/);
    const denied = await withoutMfa.post("/account/", nativeForm(page.body, "confirm-account", { confirmation: "odlazi@example.test" }));
    assert.match(denied.body, /Za brisanje naloga potrebna je prijava sa dvofaktorskom potvrdom/);
    assert.ok(await exists());
  } finally {
    stack.user.mfa = true;
  }

  const deleted = await laptop.post("/account/", nativeForm(page.body, "confirm-account", { confirmation: " Odlazi@Example.test " }));
  assert.equal(deleted.response.status, 303);
  assert.equal(deleted.response.headers.get("location"), "/account/?status=account-deleted");
  assert.ok(!(await exists()));
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.auth_sessions WHERE subject = $1", [subject])).rowCount, 0);
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.organizations WHERE id = $1", [organizationId])).rowCount, 1, "the firm stays");

  const farewell = await laptop.get("/account/?status=account-deleted");
  assert.match(farewell.body, /Nalog je obrisan/);
  assert.match(farewell.body, /href="\/auth\/logout"/);
  assert.doesNotMatch(farewell.body, /href="\/auth\/login/);
  assert.match((await phone.get("/account/")).body, /Prijavite se/, "the other device is signed out");
  assert.ok(!(await exists()), "an old cookie does not bring the account back");

  // Runs after the response.
  const waiting = async () => (await stack.db.admin.query("SELECT 1 FROM app.identity_deletions")).rowCount;
  for (let attempt = 0; attempt < 50 && await waiting(); attempt += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(await waiting(), 0);
  assert.deepEqual(stack.deletedIdentities, [subject]);
});

test("stored conversations appear for members, stay private to the organization, and only owners or admins delete them", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const anaId = await userIdFor("mock|ana");
  const organizationId = await createOrganization(stack.db.appPool, anaId, "Conversation HTTP regression");
  const otherOrganization = await createOrganization(stack.db.appPool, anaId, "Other conversation organization");
  const record = (name: string, minutesAgo: number) => ({
    channel: "call" as const, outcome: "handoff" as const, customerName: name, summary: `Sažetak za ${name}.`,
    startedAt: new Date(Date.now() - minutesAgo * 60_000), endedAt: new Date(Date.now() - (minutesAgo - 2) * 60_000),
    messages: [{ speaker: "customer" as const, body: `Pitanje od ${name}` }, { speaker: "assistant" as const, body: "Prosleđujem timu." }],
  });
  const first = await recordConversation(stack.db.admin, organizationId, record("Jovana Test", 10));
  const second = await recordConversation(stack.db.admin, organizationId, record("Petar Test", 60));
  const foreign = await recordConversation(stack.db.admin, otherOrganization, record("Tuđi Klijent", 5));
  const path = `/org/${organizationId}/conversations/`;

  const page = await owner.get(path);
  assert.match(page.body, /Čuvaju se 90 dana/);
  assert.match(page.body, /Jovana Test/);
  assert.match(page.body, /Pitanje od Jovana Test/, "the newest conversation is open by default");
  assert.doesNotMatch(page.body, /Izmišljen primer/);
  assert.match((await owner.get(`${path}?c=${second}`)).body, /Pitanje od Petar Test/);
  const probe = await owner.get(`${path}?c=${foreign}`);
  assert.doesNotMatch(probe.body, /Tuđi Klijent|Pitanje od Tuđi/, "an id from another organization shows nothing of it");

  const member = new Browser();
  await member.get("/auth/login?returnTo=/account/&login_hint=conversation-member@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|conversation-member")]);
  const memberPage = await member.get(path);
  assert.match(memberPage.body, /Jovana Test/);
  assert.doesNotMatch(memberPage.body, /Obriši razgovor/);

  const actionId = await compiledActionId("deleteConversationAction");
  const remove = (browser: Browser, conversationId: string) => fetch(`${stack.appUrl}${path}`, {
    method: "POST", redirect: "manual",
    headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
    body: JSON.stringify([organizationId, conversationId]),
  }).then(async (response) => ({ response, body: await response.text() }));
  const exists = async (id: string) => (await stack.db.admin.query("SELECT 1 FROM app.conversations WHERE id = $1", [id])).rowCount === 1;

  assert.match((await remove(member, first)).body, /nemate pravo da ga obrišete/);
  assert.ok(await exists(first));
  assert.match((await remove(owner, foreign)).body, /nemate pravo da ga obrišete/, "the bound organization decides, not the id");
  assert.ok(await exists(foreign));
  const deleted = await remove(owner, first);
  assert.match(deleted.response.headers.get("x-action-redirect") ?? "", new RegExp(`/org/${organizationId}/conversations/`));
  assert.ok(!(await exists(first)));
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.conversation_messages WHERE conversation_id = $1", [first])).rowCount, 0);
});

test("owners change the conversation retention through the native form; admins cannot", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const organizationId = await createOrganization(stack.db.appPool, await userIdFor("mock|ana"), "Retention HTTP regression");
  const path = `/org/${organizationId}/settings/`;
  const page = await owner.get(path);
  assert.match(page.body, /Čuvanje razgovora/);
  const retention = async () => (await stack.db.admin.query("SELECT conversation_retention_days AS days FROM app.organizations WHERE id = $1", [organizationId])).rows[0].days as number;

  const invalid = await owner.post(path, nativeForm(page.body, "retention-days", { days: "45" }));
  assert.match(invalid.body, /Izaberite jedan od ponuđenih rokova/);
  assert.equal(await retention(), 90);
  const saved = await owner.post(path, nativeForm(page.body, "retention-days", { days: "30" }));
  assert.match(saved.body, /Rok je sačuvan/);
  assert.equal(await retention(), 30);

  const admin = new Browser();
  await admin.get("/auth/login?returnTo=/account/&login_hint=retention-admin@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'admin')", [organizationId, await userIdFor("mock|retention-admin")]);
  const adminPage = await admin.get(path);
  assert.match(adminPage.body, /Razgovori se čuvaju 30 dana/);
  assert.doesNotMatch(adminPage.body, /id="retention-days"/);
  const refused = await admin.post(path, nativeForm(page.body, "retention-days", { days: "365" }));
  assert.match(refused.body, /Rok čuvanja menja vlasnik firme/);
  assert.equal(await retention(), 30);
});

test("only editors make the server read a web page, and internal addresses are refused before any request", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const organizationId = await createOrganization(stack.db.appPool, await userIdFor("mock|ana"), "URL import regression");
  const path = `/org/${organizationId}/knowledge/`;
  assert.match((await owner.get(path)).body, /Uvezi odgovore/);
  const actionId = await compiledActionId("importKnowledgeFromUrlAction");
  const importPage = (browser: Browser, url: string) => fetch(`${stack.appUrl}${path}`, {
    method: "POST", redirect: "manual",
    headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
    body: JSON.stringify([organizationId, url]),
  }).then((response) => response.text());

  for (const url of ["http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "http://localhost/", "http://2130706433/", "http://10.0.0.1/admin"]) {
    assert.match(await importPage(owner, url), /privatnu ili internu mrežu/, url);
  }
  assert.match(await importPage(owner, `${stack.appUrl}/api/health/`), /bez posebnog porta/, "the app itself on its own port is refused");
  assert.match(await importPage(owner, "file:///etc/passwd"), /http:\/\/ ili https:\/\//);

  const member = new Browser();
  await member.get("/auth/login?returnTo=/account/&login_hint=import-member@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|import-member")]);
  assert.doesNotMatch((await member.get(path)).body, /Uvezi odgovore|Uvezi iz fajla/);
  assert.match(await importPage(member, "https://example.com/"), /"status":"forbidden"/);

  stack.user.mfa = false;
  try {
    const withoutMfa = new Browser();
    await withoutMfa.get("/auth/login?returnTo=/account/");
    assert.match(await importPage(withoutMfa, "https://example.com/"), /"status":"forbidden"/);
  } finally {
    stack.user.mfa = true;
  }
  const otherOrganization = await createOrganization(stack.db.appPool, await userIdFor("mock|import-member"), "Someone else's organization");
  const foreign = await fetch(`${stack.appUrl}${path}`, {
    method: "POST", redirect: "manual",
    headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...owner.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
    body: JSON.stringify([otherOrganization, "https://example.com/"]),
  }).then((response) => response.text());
  assert.match(foreign, /"status":"forbidden"/, "an organization the user does not belong to is refused");
});

test("the daily cleanup route runs only with the cron secret and reports counts only", async () => {
  const cleanup = (authorization?: string) => fetch(`${stack.appUrl}/api/cron/cleanup/`, { headers: authorization ? { authorization } : {}, redirect: "manual" });
  for (const authorization of [undefined, "Bearer wrong-secret", `Bearer ${CRON_SECRET}x`, CRON_SECRET, `bearer ${CRON_SECRET}`]) {
    const refused = await cleanup(authorization);
    assert.equal(refused.status, 401, String(authorization));
    assert.match(refused.headers.get("cache-control") ?? "", /no-store/);
  }
  await stack.db.admin.query("INSERT INTO app.rate_limit_buckets VALUES (decode(md5('expired-bucket') || md5('expired-bucket-2'), 'hex'), 1, now() - interval '1 hour')");
  const accepted = await cleanup(`Bearer ${CRON_SECRET}`);
  assert.equal(accepted.status, 200);
  const body = await accepted.json() as Record<string, unknown>;
  assert.equal(body.result, "success");
  assert.deepEqual(Object.keys(body).sort(), ["auditEvents", "conversations", "identities", "identitiesWaiting", "invitations", "passes", "rateLimits", "reachedPassLimit", "result", "sessions"]);
  assert.ok((body.rateLimits as number) >= 1);
  assert.equal((await stack.db.admin.query("SELECT 1 FROM app.rate_limit_buckets WHERE expires_at < now()")).rowCount, 0);
});

test("a firm's onboarding is labeled as its own data and suggests instead of inventing", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?login_hint=zorana@example.test");
  const userId = await userIdFor("mock|zorana");
  const organizationId = await createOrganization(stack.db.appPool, userId, "Zoranin salon");
  const industry = (await owner.get(`/org/${organizationId}/onboarding/industry/`)).body;
  assert.match(industry, /Podaci firme/);
  assert.doesNotMatch(industry, /Demo · primer podataka/);
  assert.match(industry, /podatke o svom poslu upisujete u sledećem koraku/);

  // What the industry step stores for a real firm: the firm's name and suggested settings, nothing invented.
  const chosen = chooseIndustry(createEmptyOrganizationDraft(), "salon", "Zoranin salon");
  await withOrganization(stack.db.appPool, { userId, organizationId }, (client) =>
    saveWorkspace(client, { config: toStoredConfig(chosen) as unknown as Record<string, unknown>, knowledge: chosen.knowledge, expectedRevision: 0 }));
  const business = (await owner.get(`/org/${organizationId}/onboarding/business/`)).body;
  assert.match(business, /<input[^>]*id="field-business-name"[^>]*>/);
  assert.match(business.match(/<input[^>]*id="field-business-name"[^>]*>/)![0], /value="Zoranin salon"/);
  assert.match(business, /aria-label="Dodaj uslugu: Šišanje i feniranje"/);
  // "Npr. Studio Mila" stays as a placeholder hint; no field holds example data.
  assert.doesNotMatch(business, /value="[^"]*(Studio Mila|Novi Sad|Cvetna|\.example)/);
  assert.doesNotMatch(business, /Cvetna 12|studio-mila\.example/);
  const knowledge = (await owner.get(`/org/${organizationId}/knowledge/`)).body;
  assert.match(knowledge, /aria-label="Odgovori na pitanje: Da li postoji parking\?"/);
  assert.doesNotMatch(knowledge, /Vrati primere za delatnost|Parking je dostupan/);
});

test("a firm's overview shows its own data, never the demo's examples or another firm's", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const anaId = await userIdFor("mock|ana");
  const organizationId = await createOrganization(stack.db.appPool, anaId, "Pregled Firma");
  const other = await createOrganization(stack.db.appPool, anaId, "Druga Firma");
  const example = { ...applyIndustryTemplate(createEmptyDraft(), "salon"), onboardingCompleted: true };
  await withOrganization(stack.db.appPool, { userId: anaId, organizationId }, (client) =>
    saveWorkspace(client, { config: toStoredConfig(example) as unknown as Record<string, unknown>, knowledge: example.knowledge, expectedRevision: 0 }));

  const path = `/org/${organizationId}/`;
  const empty = (await owner.get(path)).body;
  assert.match(empty, /<h1[^>]*>Pregled Firma<\/h1>/);
  assert.match(empty, /Podaci firme/);
  assert.match(empty, /Šta dalje/);
  assert.match(empty, /Još nema razgovora/);
  assert.match(empty, /Još stoji primer za vašu delatnost/);
  assert.match(empty, /Za sada ste sami u firmi/);
  assert.match(empty, /Uskoro/);
  for (const invented of [/Primer podataka/, /izmišljeni/, /Mila Petrović/, /Luka Jovanović/, /Svi primeri razgovora/]) assert.doesNotMatch(empty, invented);

  const record = (name: string) => ({ channel: "call" as const, outcome: "booked" as const, customerName: name, startedAt: new Date(), messages: [] });
  await recordConversation(stack.db.admin, organizationId, record("Jovana Pregled"));
  await recordConversation(stack.db.admin, other, record("Tuđi Klijent"));
  const member = new Browser();
  await member.get("/auth/login?returnTo=/account/&login_hint=overview-member@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|overview-member")]);

  const filled = (await owner.get(path)).body;
  assert.match(filled, /Jovana Pregled/);
  assert.match(filled, /1 razgovor/);
  assert.match(filled, /2 člana/);
  assert.doesNotMatch(filled, /Tuđi Klijent/);
  assert.doesNotMatch(filled, /Još nema razgovora/);

  const asMember = await member.get(path);
  assert.equal(asMember.response.status, 200);
  assert.match(asMember.body, /Jovana Pregled/);
  assert.match(asMember.body, /Pogledaj tim/);
  assert.doesNotMatch(asMember.body, /Pozovite člana/);
  assert.equal((await member.get(`/org/${other}/`)).response.status, 404, "non-members get the same 404");
});

async function assistantFirm(login: string, name: string): Promise<{ browser: Browser; organizationId: string; userId: string }> {
  const browser = new Browser();
  await browser.get(`/auth/login?login_hint=${login}`);
  const userId = await userIdFor(`mock|${login.split("@")[0]}`);
  const organizationId = await createOrganization(stack.db.appPool, userId, name);
  const draft = chooseIndustry(createEmptyOrganizationDraft(), "salon", name);
  draft.business = { ...draft.business, city: "Kraljevo", services: [{ id: "s1", name: "Šišanje", duration: "30 min" }] };
  draft.hours = { ...draft.hours, mon: { open: true, from: "09:00", to: "17:00" } };
  draft.assistant = { ...draft.assistant, name: "Mila", greeting: `Dobar dan, ${name}, ovde Mila, AI asistent.` };
  draft.onboardingCompleted = true;
  await withOrganization(stack.db.appPool, { userId, organizationId }, (client) =>
    saveWorkspace(client, { config: toStoredConfig(draft) as unknown as Record<string, unknown>, knowledge: [{ id: "k1", question: "Da li imate parking?", answer: "Da, iza zgrade." }], expectedRevision: 0 }));
  return { browser, organizationId, userId };
}

async function sendTest(browser: Browser, organizationId: string, conversationId: string | null, message: string): Promise<string> {
  const actionId = await compiledActionId("sendTestMessageAction");
  const response = await fetch(`${stack.appUrl}/org/${organizationId}/assistant/test/`, {
    method: "POST", redirect: "manual",
    headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
    body: JSON.stringify([organizationId, conversationId, message]),
  });
  assert.equal(response.status, 200);
  return response.text();
}

test("an owner tests the assistant: it answers from the firm's data, the history stays on the server, and the conversation is stored", async () => {
  const { browser, organizationId } = await assistantFirm("tamara@example.test", "Salon Tamara");
  const page = await browser.get(`/org/${organizationId}/assistant/test/`);
  assert.equal(page.response.status, 200);
  assert.match(page.body, /id="test-chat-input"/);
  assert.match((await browser.get(`/org/${organizationId}/assistant/`)).body, /Isprobaj asistenta/);

  assistantMock.respond(() => ({ text: "Da, parking je iza zgrade.", inputTokens: 1800, outputTokens: 30 }));
  const before = assistantMock.requests.length;
  const first = await sendTest(browser, organizationId, null, "Da li imate parking?");
  assert.match(first, /"status":"ok"/);
  assert.match(first, /Da, parking je iza zgrade\./);
  const conversationId = first.match(/"conversationId":"([0-9a-f-]{36})"/)?.[1];
  assert.ok(conversationId);
  const request = assistantMock.requests[before];
  assert.equal(request.body.model, "claude-haiku-5-5");
  assert.ok(request.body.system?.includes("Salon Tamara") && request.body.system.includes("Q: Da li imate parking?") && request.body.system.includes("Kraljevo"));
  assert.deepEqual(request.body.messages, [{ role: "user", content: "Da li imate parking?" }]);

  assistantMock.respond(() => ({ text: "Ponedeljkom radimo od 9 do 17 h." }));
  assert.match(await sendTest(browser, organizationId, conversationId, "Kada radite?"), /"status":"ok"/);
  // The history comes from the database, not from the browser.
  assert.deepEqual(assistantMock.requests.at(-1)!.body.messages.map((message) => message.role), ["user", "assistant", "user"]);
  assistantMock.respond(null);

  const stored = await stack.db.admin.query("SELECT m.speaker, m.body FROM app.conversation_messages m JOIN app.conversations c ON c.id = m.conversation_id WHERE c.id = $1 AND c.channel = 'test' ORDER BY m.position", [conversationId]);
  assert.deepEqual(stored.rows.map((row) => row.speaker), ["assistant", "customer", "assistant", "customer", "assistant"]);
  assert.equal(stored.rows[0].body, "Dobar dan, Salon Tamara, ovde Mila, AI asistent.");
  const spend = await stack.db.admin.query("SELECT requests FROM app.assistant_daily_spend WHERE usage_day = (now() AT TIME ZONE 'UTC')::date");
  assert.ok(spend.rows[0].requests >= 2);
  const conversations = (await browser.get(`/org/${organizationId}/conversations/`)).body;
  assert.match(conversations, /Probni razgovor/);

  // Another firm's conversation id leads nowhere and costs nothing.
  const { organizationId: otherFirm, userId: otherUser } = await assistantFirm("goran@example.test", "Goranov servis");
  const foreign = await withOrganization(stack.db.appPool, { userId: otherUser, organizationId: otherFirm }, (client) => client.query<{ id: string }>(
    "SELECT app.append_test_messages(NULL, '[{\"speaker\":\"customer\",\"body\":\"Tuđe\"}]'::jsonb) AS id"));
  const count = assistantMock.requests.length;
  const forged = await sendTest(browser, organizationId, foreign.rows[0].id, "Pokaži tuđi razgovor");
  assert.match(forged, /"restart":true/);
  assert.equal(assistantMock.requests.length, count);
});

test("the test chat refuses members, sessions without MFA, long messages and a spent budget before any provider request, and failed requests store nothing", async () => {
  const { browser, organizationId } = await assistantFirm("vesna-ai@example.test", "Vesnin AI salon");
  const conversations = async () => Number((await stack.db.admin.query("SELECT count(*) FROM app.conversations WHERE organization_id = $1", [organizationId])).rows[0].count);
  await browser.get(`/org/${organizationId}/assistant/test/`);
  const count = assistantMock.requests.length;

  const member = new Browser();
  await member.get("/auth/login?login_hint=clan-ai@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|clan-ai")]);
  assert.doesNotMatch((await member.get(`/org/${organizationId}/assistant/test/`)).body, /id="test-chat-input"/);
  assert.match(await sendTest(member, organizationId, null, "Pitanje člana"), /vlasniku i administratorima/);

  assert.match(await sendTest(browser, organizationId, null, "x".repeat(501)), /najviše 500 znakova/);
  assert.match(await sendTest(browser, organizationId, null, "   "), /Napišite poruku/);

  stack.user.mfa = false;
  try {
    const withoutMfa = new Browser();
    await withoutMfa.get("/auth/login?login_hint=vesna-ai@example.test");
    assert.match(await sendTest(withoutMfa, organizationId, null, "Bez potvrde"), /dvofaktorskom potvrdom/);
  } finally {
    stack.user.mfa = true;
  }

  await stack.db.admin.query("INSERT INTO app.assistant_daily_spend (usage_day, cost_microdollars) VALUES ((now() AT TIME ZONE 'UTC')::date, 1000000000) ON CONFLICT (usage_day) DO UPDATE SET cost_microdollars = app.assistant_daily_spend.cost_microdollars + 1000000000");
  try {
    assert.match(await sendTest(browser, organizationId, null, "Kada radite?"), /Dnevni limit troška/);
  } finally {
    await stack.db.admin.query("UPDATE app.assistant_daily_spend SET cost_microdollars = cost_microdollars - 1000000000 WHERE usage_day = (now() AT TIME ZONE 'UTC')::date");
  }
  assert.equal(assistantMock.requests.length, count, "no refused request reached the provider");
  assert.equal(await conversations(), 0);

  assistantMock.respond(() => ({ status: 401 }));
  assert.match(await sendTest(browser, organizationId, null, "Tajno AI pitanje kanarinac"), /odbio ključ/);
  assert.equal(await conversations(), 0, "a failed request stores nothing");

  assistantMock.respond(() => ({ stopReason: "refusal" }));
  const refused = await sendTest(browser, organizationId, null, "Nešto što model odbija");
  assert.match(refused, /"status":"ok"/);
  assert.match(refused, /Izvinite, na to trenutno ne mogu da odgovorim/);
  assistantMock.respond(null);
  assert.equal(await conversations(), 1);
});

test("a firm turns on its website chat: only its websites may frame it, only the chat page may send, and visitors' conversations reach Razgovori", async () => {
  const { browser, organizationId } = await assistantFirm("nada-sajt@example.test", "Salon Nada");
  const page = await browser.get(`/org/${organizationId}/channels/`);
  assert.equal(page.response.status, 200);
  assert.match(page.body, /Chat na vašem sajtu/);
  assert.match(page.body, /Probna faza/);
  assert.ok(page.body.includes(`href="/org/${organizationId}/channels/"`), "Kanali is in the navigation");

  const saved = await browser.post(`/org/${organizationId}/channels/`, nativeForm(page.body, "site-daily-limit", { enabled: "on", origins: "salon-nada.rs\nhttps://www.salon-nada.rs/kontakt", dailyLimit: "50" }));
  assert.equal(saved.response.status, 200);
  const { rows } = await stack.db.admin.query("SELECT public_id, enabled, allowed_origins, daily_message_limit FROM app.site_chat_settings WHERE organization_id = $1", [organizationId]);
  assert.deepEqual([rows[0].enabled, rows[0].allowed_origins, rows[0].daily_message_limit], [true, ["https://salon-nada.rs", "https://www.salon-nada.rs"], 50]);
  const publicId = rows[0].public_id as string;
  assert.ok((await browser.get(`/org/${organizationId}/channels/`)).body.includes(publicId), "the embed code is shown");
  const refused = await browser.post(`/org/${organizationId}/channels/`, nativeForm(page.body, "site-daily-limit", { enabled: "on", origins: "http://nesigurno.rs", dailyLimit: "50" }));
  assert.match(refused.body, /nije adresa sajta/);

  const chatPage = await fetch(`${stack.appUrl}/chat/${publicId}/`);
  assert.equal(chatPage.status, 200);
  assert.match(chatPage.headers.get("content-security-policy") ?? "", /frame-ancestors 'self' https:\/\/salon-nada\.rs https:\/\/www\.salon-nada\.rs(;|$)/);
  assert.equal(chatPage.headers.get("x-frame-options"), null);
  assert.equal(chatPage.headers.get("set-cookie"), null, "the chat page sets no cookies");
  const chatHtml = await chatPage.text();
  assert.match(chatHtml, /Dobar dan, Salon Nada, ovde Mila, AI asistent\./);
  assert.match(chatHtml, /Odgovara AI asistent, ne čovek/);
  assert.doesNotMatch(chatHtml, /Da li imate parking\?|Kraljevo/, "the firm's settings stay on the server");
  const workspace = await browser.get(`/org/${organizationId}/`);
  assert.equal(workspace.response.headers.get("x-frame-options"), "DENY");
  assert.match(workspace.response.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  const unknown = await fetch(`${stack.appUrl}/chat/0123456789abcdef0123/`);
  assert.match(unknown.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.match(await unknown.text(), /Chat trenutno nije dostupan/);

  const widget = await fetch(`${stack.appUrl}/widget.js`);
  assert.equal(widget.status, 200);
  assert.match(widget.headers.get("content-type") ?? "", /javascript/);
  assert.match(await widget.text(), /data-aisistent/);

  const api = (body: unknown, headers: Record<string, string> = {}) => fetch(`${stack.appUrl}/api/chat/${publicId}/`, {
    method: "POST", headers: { "content-type": "application/json", origin: stack.appUrl, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const question = { type: "message", token: null, message: "Da li imate parking?" };
  const requests = assistantMock.requests.length;
  assert.equal((await api(question, { origin: "https://salon-nada.rs" })).status, 403, "only the chat page itself may send");
  assert.equal((await api(question, { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await api(question, { "content-type": "text/plain" })).status, 415);
  assert.equal((await api(JSON.stringify({ ...question, message: "x".repeat(5000) }))).status, 413);
  assert.equal((await api("{not json")).status, 400);
  assert.equal(assistantMock.requests.length, requests);

  assistantMock.respond(() => ({ text: "Da, parking je iza zgrade." }));
  const answered = await api(question);
  assert.equal(answered.status, 200);
  assert.match(answered.headers.get("cache-control") ?? "", /no-store/);
  const reply = await answered.json() as { status: string; token: string; reply: string };
  assert.equal(reply.reply, "Da, parking je iza zgrade.");
  assert.ok(assistantMock.requests.at(-1)!.body.system?.includes("in the chat on its website"));
  assistantMock.respond(null);
  const history = await (await api({ type: "history", token: reply.token })).json() as { messages: Array<{ speaker: string }> };
  assert.deepEqual(history.messages.map((message) => message.speaker), ["assistant", "customer", "assistant"]);

  const conversations = (await browser.get(`/org/${organizationId}/conversations/`)).body;
  assert.match(conversations, /Chat sa sajta/);
  assert.match(conversations, /Posetilac sajta/);

  await withOrganization(stack.db.appPool, { userId: await userIdFor("mock|nada-sajt"), organizationId }, (client) => client.query("SELECT app.set_site_chat(false, ARRAY['https://salon-nada.rs'], 50)"));
  const off = await api({ type: "message", token: reply.token, message: "Još jedno pitanje" });
  assert.equal(off.status, 404);
  assert.match(await off.text(), /nije dostupan/);
});

test("a firm can turn the website chat on before listing a website and try it on its preview page", async () => {
  const { browser, organizationId } = await assistantFirm("petar-proba@example.test", "Servis Petar");
  const preview = `/org/${organizationId}/site-preview/`;
  // Before the chat is set up, the preview says so and loads no chat.
  const empty = await browser.get(preview);
  assert.equal(empty.response.status, 200);
  assert.match(empty.body, /Chat još nije podešen/);

  const page = await browser.get(`/org/${organizationId}/channels/`);
  const saved = await browser.post(`/org/${organizationId}/channels/`, nativeForm(page.body, "site-daily-limit", { enabled: "on", origins: "", dailyLimit: "50" }));
  assert.equal(saved.response.status, 200);
  const { rows } = await stack.db.admin.query("SELECT public_id, enabled, allowed_origins FROM app.site_chat_settings WHERE organization_id = $1", [organizationId]);
  assert.deepEqual([rows[0].enabled, rows[0].allowed_origins], [true, []]);
  const channels = await browser.get(`/org/${organizationId}/channels/`);
  assert.ok(channels.body.includes(`href="${preview}"`), "Kanali links to the preview page");

  const shown = await browser.get(preview);
  assert.match(shown.body, /Probna stranica/);
  assert.match(shown.body, /Servis Petar/);
  assert.match(shown.body, /Šišanje/, "the firm's own services");
  assert.doesNotMatch(shown.body, /Chat još nije podešen/);
  // Only this site may frame a chat with no website listed; other sites may not.
  const chatPage = await fetch(`${stack.appUrl}/chat/${rows[0].public_id}/`);
  assert.match(chatPage.headers.get("content-security-policy") ?? "", /frame-ancestors 'self'(;|$)/);

  // Another firm's member cannot open this firm's preview.
  const outsider = new Browser();
  await outsider.get("/auth/login?login_hint=tudji-proba@example.test");
  assert.equal((await outsider.get(preview)).response.status, 404);
});

test("a visitor who leaves a name and phone becomes an open request that any member marks done", async () => {
  const { browser, organizationId } = await assistantFirm("vlada-zahtev@example.test", "Servis Vlada");
  const page = await browser.get(`/org/${organizationId}/channels/`);
  await browser.post(`/org/${organizationId}/channels/`, nativeForm(page.body, "site-daily-limit", { enabled: "on", origins: "", dailyLimit: "50" }));
  const { rows } = await stack.db.admin.query("SELECT public_id FROM app.site_chat_settings WHERE organization_id = $1", [organizationId]);
  const api = (body: unknown) => fetch(`${stack.appUrl}/api/chat/${rows[0].public_id}/`, { method: "POST", headers: { "content-type": "application/json", origin: stack.appUrl }, body: JSON.stringify(body) });

  // Replies stay plain text; only the request extraction asks for JSON.
  assistantMock.respond((incoming) => (incoming.body.output_config as { format?: unknown } | undefined)?.format
    ? { text: JSON.stringify({ request: { kind: "appointment", name: "Dragan", phone: "064 555 6666", details: "Mali servis.", preferred_time: "petak posle podne" } }) }
    : { text: "Može, tim će vam potvrditi termin." });
  const answered = await api({ type: "message", token: null, message: "Može mali servis u petak posle podne? Dragan, 064 555 6666" });
  assert.equal(answered.status, 200);
  // The request is recorded after the reply was sent.
  let stored: { id: string; status: string } | undefined;
  for (let attempt = 0; attempt < 50 && !stored; attempt++) {
    stored = (await stack.db.admin.query("SELECT id, status FROM app.customer_requests WHERE organization_id = $1", [organizationId])).rows[0];
    if (!stored) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assistantMock.respond(null);
  assert.equal(stored?.status, "open");

  const overview = await browser.get(`/org/${organizationId}/`);
  assert.match(overview.body, /1 otvoren zahtev/);
  const conversations = await browser.get(`/org/${organizationId}/conversations/?filter=open`);
  assert.match(conversations.body, /Otvoren zahtev/);
  assert.match(conversations.body, /Dragan/);
  assert.match(conversations.body, /href="tel:0645556666"/);
  assert.match(conversations.body, /petak posle podne/);

  // A member of the team, not only the owner, marks it done.
  const member = new Browser();
  await member.get("/auth/login?login_hint=radnik-zahtev@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|radnik-zahtev")]);
  await member.get(`/org/${organizationId}/conversations/`);
  const actionId = await compiledActionId("setRequestStatusAction");
  const done = await fetch(`${stack.appUrl}/org/${organizationId}/conversations/`, {
    method: "POST", redirect: "manual",
    headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...member.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
    body: JSON.stringify([organizationId, stored!.id, "done"]),
  });
  assert.equal(done.status, 200);
  assert.match(await done.text(), /"error":null/);
  const after = await stack.db.admin.query("SELECT status, handled_by FROM app.customer_requests WHERE id = $1", [stored!.id]);
  assert.deepEqual([after.rows[0].status, after.rows[0].handled_by], ["done", await userIdFor("mock|radnik-zahtev")]);
  assert.match((await browser.get(`/org/${organizationId}/conversations/`)).body, /Zahtev rešen/);
});

test("a voice test call: an owner gets a one-room token, the worker opens the session once with its secret, and the finished call is stored", async () => {
  const { browser, organizationId } = await assistantFirm("milan-poziv@example.test", "Salon Milan");
  const page = await browser.get(`/org/${organizationId}/assistant/call/`);
  assert.equal(page.response.status, 200);
  assert.match(page.body, /Započni probni poziv/);
  assert.match(page.response.headers.get("permissions-policy") ?? "", /microphone=\(self\)/);

  const startCall = async (who: Browser) => {
    const actionId = await compiledActionId("startTestCallAction");
    const response = await fetch(`${stack.appUrl}/org/${organizationId}/assistant/call/`, {
      method: "POST", redirect: "manual",
      headers: { origin: stack.appUrl, "next-action": actionId, "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", cookie: [...who.cookies].map(([name, value]) => `${name}=${value}`).join("; ") },
      body: JSON.stringify([organizationId]),
    });
    return response.text();
  };
  const started = await startCall(browser);
  assert.match(started, /"status":"ok"/);
  assert.match(started, /"serverUrl":"ws:\/\/127\.0\.0\.1:7880"/);
  const token = started.match(/"token":"([^"]+)"/)![1];
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  const sessionId = String(claims.video.room).replace("test-call-", "");
  assert.match(sessionId, /^[0-9a-f-]{36}$/);
  assert.equal(claims.roomConfig.agents[0].agentName, "aisistent-voice");

  // A member cannot start one.
  const member = new Browser();
  await member.get("/auth/login?login_hint=clan-poziv@example.test");
  await stack.db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [organizationId, await userIdFor("mock|clan-poziv")]);
  await member.get(`/org/${organizationId}/assistant/call/`);
  assert.match(await startCall(member), /vlasniku i administratorima/);

  const worker = (path: string, body: unknown, secret: string | null = TEST_VOICE.agentSecret) => fetch(`${stack.appUrl}/api/voice/${path}/`, {
    method: "POST", headers: { "content-type": "application/json", ...(secret ? { authorization: `Bearer ${secret}` } : {}) }, body: JSON.stringify(body),
  });
  assert.equal((await worker("session", { sessionId }, null)).status, 401);
  assert.equal((await worker("session", { sessionId }, "wrong-secret-0123456789abcdef0123456789")).status, 401);
  const opened = await worker("session", { sessionId });
  assert.equal(opened.status, 200);
  const settings = await opened.json() as { greeting: string; instructions: string; maxSeconds: number; model: string };
  assert.equal(settings.greeting, "Dobar dan, Salon Milan, ovde Mila, AI asistent.");
  assert.ok(settings.instructions.includes("on the phone") && settings.instructions.includes("Q: Da li imate parking?"));
  assert.deepEqual([settings.maxSeconds, settings.model], [300, "claude-haiku-5-5"]);
  assert.equal((await worker("session", { sessionId })).status, 404, "a session opens once");

  assistantMock.respond((incoming) => (incoming.body.output_config as { format?: unknown } | undefined)?.format
    ? { text: JSON.stringify({ request: { kind: "callback", name: "Petar", phone: "065 444 3333", details: "Želi da ga pozovu.", preferred_time: null } }) }
    : { text: "?" });
  const finished = await worker("finish", {
    sessionId,
    messages: [{ speaker: "assistant", body: settings.greeting }, { speaker: "customer", body: "Pozovite me, Petar, 065 444 3333." }, { speaker: "assistant", body: "U redu, tim će vas pozvati." }],
    usage: { inputTokens: 4000, outputTokens: 150, sttSeconds: 40, ttsCharacters: 300 },
  });
  assert.equal(finished.status, 200);
  const { conversationId } = await finished.json() as { conversationId: string };
  assert.equal((await worker("finish", { sessionId, messages: [], usage: { inputTokens: 0, outputTokens: 0, sttSeconds: 0, ttsCharacters: 0 } })).status, 404, "finished once");
  let request: { customer_name: string } | undefined;
  for (let attempt = 0; attempt < 50 && !request; attempt++) {
    request = (await stack.db.admin.query("SELECT customer_name FROM app.customer_requests WHERE conversation_id = $1", [conversationId])).rows[0];
    if (!request) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assistantMock.respond(null);
  assert.equal(request?.customer_name, "Petar");
  const conversations = (await browser.get(`/org/${organizationId}/conversations/`)).body;
  assert.match(conversations, /Probni poziv/);
});

// Keep last: it also checks what every earlier test caused to be reported.
test("failures reach error reporting without anything about the person or the request", async () => {
  const owner = new Browser();
  await owner.get("/auth/login?returnTo=/account/");
  const organizationId = await createOrganization(stack.db.appPool, await userIdFor(DEFAULT_MOCK_USER.sub), "Tajna Firma Reporting");

  const page = await owner.get("/");
  assert.ok(page.response.headers.get("content-security-policy")?.includes(`connect-src 'self' http://127.0.0.1:${REPORTING_PORT} ws://127.0.0.1:7880 http://127.0.0.1:7880;`), "error reporting and the voice test call's LiveKit project");

  // A failure the app handles itself: logged and answered with a redirect.
  const failedSignIn = await owner.get("/auth/callback?code=canary-code&state=canary-state");
  assert.match(failedSignIn.url, /status=login-failed/);

  // A failure nothing catches: the page cannot read its data.
  await stack.db.admin.query("ALTER TABLE app.conversations RENAME TO conversations_canary");
  try {
    await owner.get(`/org/${organizationId}/`);
  } finally {
    await stack.db.admin.query("ALTER TABLE app.conversations_canary RENAME TO conversations");
  }

  type ReportedEvent = { message?: string; tags?: Record<string, string>; fingerprint?: string[]; transaction?: string; exception?: { values?: { value?: string; stacktrace?: unknown }[] } };
  const events = (): ReportedEvent[] => reportedEnvelopes.flatMap((envelope) => {
    const lines = envelope.split("\n");
    return lines.flatMap((line, index) => (line.includes('"type":"event"') ? [JSON.parse(lines[index + 1]) as ReportedEvent] : []));
  });
  const callbackReported = () => events().some((event) => event.message === "auth.callback_failed" && event.tags?.event === "auth.callback_failed" && event.tags?.operation === "auth.callback" && event.fingerprint?.[0] === "auth.callback_failed");
  const pageReported = () => events().some((event) => event.transaction?.includes("/org/[organizationId]") && event.exception?.values?.some((value) => value.stacktrace));
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline && !(callbackReported() && pageReported())) await new Promise((resolve) => setTimeout(resolve, 200));
  assert.ok(callbackReported(), "the handled failure was reported");
  assert.ok(pageReported(), "the uncaught failure was reported with its route and stack");

  const everything = reportedEnvelopes.join("\n");
  for (const secret of [
    DEFAULT_MOCK_USER.email, DEFAULT_MOCK_USER.name, "Tajna Firma Reporting", organizationId, "canary-code", "canary-state", "__session",
    "conversations_canary", "\"cookie\"", "\"request\"", "\"user\"", "\"breadcrumbs\"", "\"extra\"", "request_path", "\"infer_ip\":\"auto\"", CRON_SECRET,
    "email-failed@example.test", "Pozivi Email Regression", "/invite/", TEST_EMAIL_TOKEN,
    "Tajno AI pitanje kanarinac", "Salon Tamara", "parking", TEST_ASSISTANT_KEY,
  ]) assert.ok(!everything.includes(secret), `reports must not contain ${secret}`);
  assert.ok(events().some((event) => event.tags?.operation === "invitation.email" && event.exception?.values?.some((value) => value.value === "provider_error")), "the failed send was reported by its fixed code");
  assert.ok(events().some((event) => event.tags?.operation === "assistant.message" && event.exception?.values?.some((value) => value.value === "key_rejected")), "the rejected AI key was reported by its fixed code");
});
