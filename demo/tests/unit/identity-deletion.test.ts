import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Pool } from "pg";
import { deletionPhrase, matchesDeletionPhrase } from "../../lib/auth/deletion-phrase.ts";
import { IdentityDeletionError, identityDeletionConfig, processIdentityDeletions, type IdentityDeletionConfig } from "../../lib/auth/identity-deletion.ts";
import { untilMigrated } from "../../lib/db/missing-migration.ts";

const ENV = { AUTH0_DOMAIN: "firma.eu.auth0.com", AUTH0_MANAGEMENT_CLIENT_ID: " klijent ", AUTH0_MANAGEMENT_CLIENT_SECRET: " tajna " };

/** The three queue functions of migration 0014 over an array. */
function queue(...waiting: string[]) {
  const pool = {
    query: async (sql: string, [value]: [unknown?] = []) => {
      if (sql.includes("claim_identity_deletions")) return { rows: waiting.slice(0, value as number).map((subject) => ({ subject })) };
      if (sql.includes("finish_identity_deletion")) waiting.splice(waiting.indexOf(value as string), 1);
      return { rows: [{ waiting: waiting.length }] };
    },
  };
  return { waiting, pool: pool as unknown as Pool };
}

type Provider = { config: IdentityDeletionConfig; requests: { method: string; url: string; authorization: string | undefined; body: string }[] };

async function withProvider(answer: (request: IncomingMessage) => { status: number; body?: unknown; location?: string }, run: (provider: Provider) => Promise<void>): Promise<void> {
  const requests: Provider["requests"] = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += String(chunk);
    requests.push({ method: request.method!, url: request.url!, authorization: request.headers.authorization, body });
    const { status, body: reply, location } = answer(request);
    response.writeHead(status, { "content-type": "application/json", ...(location ? { location } : {}) }).end(reply === undefined ? undefined : JSON.stringify(reply));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const config = identityDeletionConfig({ ...ENV, AUTH0_DOMAIN: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
    assert.ok(config);
    await run({ config, requests });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

const failsWith = (code: string) => (error: unknown) => error instanceof IdentityDeletionError && error.code === code && error.message === code;
const token = { status: 200, body: { access_token: "privremeni-token" } };

test("removing identities stays off until its own application and the tenant are set", () => {
  assert.deepEqual(identityDeletionConfig(ENV), {
    clientId: "klijent", clientSecret: "tajna",
    audience: "https://firma.eu.auth0.com/api/v2/", tokenUrl: "https://firma.eu.auth0.com/oauth/token", usersUrl: "https://firma.eu.auth0.com/api/v2/users/",
  });
  for (const missing of Object.keys(ENV)) assert.equal(identityDeletionConfig({ ...ENV, [missing]: " " }), null, missing);
  for (const domain of ["http://firma.eu.auth0.com", "nije adresa"]) assert.equal(identityDeletionConfig({ ...ENV, AUTH0_DOMAIN: domain }), null, domain);
  assert.ok(identityDeletionConfig({ ...ENV, AUTH0_DOMAIN: "http://127.0.0.1:4491" }));
  assert.equal(identityDeletionConfig({ ...ENV, AUTH0_DOMAIN: "http://127.0.0.1:4491", NODE_ENV: "production" }), null, "plain HTTP never in production");
});

test("each waiting identity is deleted with a short-lived token, and one already gone counts as deleted", async () => {
  const { pool, waiting } = queue("auth0|prvi/1", "google-oauth2|drugi");
  await withProvider(({ url }) => url === "/oauth/token" ? token : { status: url!.includes("google") ? 404 : 204 }, async ({ config, requests }) => {
    assert.deepEqual(await processIdentityDeletions(pool, config), { identities: 2, identitiesWaiting: 0 });
    assert.deepEqual(waiting, []);
    assert.deepEqual(requests.map(({ method, url }) => `${method} ${url}`), ["POST /oauth/token", "DELETE /api/v2/users/auth0%7Cprvi%2F1", "DELETE /api/v2/users/google-oauth2%7Cdrugi"]);
    assert.deepEqual(JSON.parse(requests[0].body), { grant_type: "client_credentials", client_id: "klijent", client_secret: "tajna", audience: config.audience });
    assert.equal(requests[1].authorization, "Bearer privremeni-token");
  });
});

test("with nothing waiting or without configuration the provider is not contacted", async () => {
  await withProvider(() => ({ status: 500 }), async ({ config, requests }) => {
    assert.deepEqual(await processIdentityDeletions(queue().pool, config), { identities: 0, identitiesWaiting: 0 });
    assert.deepEqual(await processIdentityDeletions(queue("auth0|ceka").pool, null), { identities: 0, identitiesWaiting: 1 });
    assert.equal(requests.length, 0);
  });
});

test("one failed identity stays in the queue and does not hold back the others", async () => {
  const { pool, waiting } = queue("auth0|los", "auth0|dobar");
  await withProvider(({ url }) => url === "/oauth/token" ? token : { status: url!.includes("los") ? 500 : 204 }, async ({ config }) => {
    await assert.rejects(processIdentityDeletions(pool, config), failsWith("provider_error"));
    assert.deepEqual(waiting, ["auth0|los"]);
  });
});

test("a refusal, a limit, a redirect or a broken token ends the run and keeps the queue", async () => {
  const cases = [
    { reply: { status: 401 }, code: "credentials_rejected", requests: 1 },
    { reply: { status: 200, body: { nothing: true } }, code: "provider_error", requests: 1 },
    { reply: { status: 302, location: "http://127.0.0.1:1/" }, code: "unreachable", requests: 1 },
    { reply: token, remove: { status: 403 }, code: "credentials_rejected", requests: 2 },
    { reply: token, remove: { status: 429 }, code: "rate_limited", requests: 2 },
  ];
  for (const { reply, remove, code, requests: expected } of cases) {
    const { pool, waiting } = queue("auth0|a", "auth0|b");
    await withProvider(({ url }) => url === "/oauth/token" ? reply : remove!, async ({ config, requests }) => {
      await assert.rejects(processIdentityDeletions(pool, config), failsWith(code));
      assert.equal(waiting.length, 2);
      assert.equal(requests.length, expected);
    });
  }
  const { pool } = queue("auth0|a");
  await assert.rejects(processIdentityDeletions(pool, identityDeletionConfig({ ...ENV, AUTH0_DOMAIN: "http://127.0.0.1:1" })), failsWith("unreachable"));
});

test("the confirmation repeats the address, or fixed words without one", () => {
  assert.equal(deletionPhrase("Ana@example.test"), "Ana@example.test");
  assert.equal(deletionPhrase(null), "obrisi nalog");
  assert.ok(matchesDeletionPhrase("  ana@EXAMPLE.test ", "Ana@example.test"));
  for (const typed of ["", "ana@example.tes", "obrisi nalog"]) assert.ok(!matchesDeletionPhrase(typed, "Ana@example.test"), typed);
});

test("only a missing database function counts as a migration not applied yet", async () => {
  assert.equal(await untilMigrated(Promise.resolve(3), 0), 3);
  assert.equal(await untilMigrated(Promise.reject(Object.assign(new Error("no function"), { code: "42883" })), 0), 0);
  await assert.rejects(untilMigrated(Promise.reject(Object.assign(new Error("denied"), { code: "42501" })), 0), /denied/);
});
