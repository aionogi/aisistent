import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { PostgresSessionStore } from "../../lib/auth/session-store.ts";
import { AccountDeletionError, claimIdentityDeletions, countIdentityDeletions, deleteAccount, finishIdentityDeletion, listSoleOwnerships } from "../../lib/db/account-deletion.ts";
import { withOrganization, withUser } from "../../lib/db/context.ts";
import { addKnowledge, createOrganization, listKnowledge, provisionUser } from "../../lib/db/repositories.ts";
import { acceptInvitation, changeMemberRole, createInvitation, getAuditLog } from "../../lib/db/team.ts";
import { startTestDatabase, type TestDatabase } from "./harness.ts";

let db: TestDatabase;
let store: PostgresSessionStore;
before(async () => {
  db = await startTestDatabase();
  store = new PostgresSessionStore(db.appPool, "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef");
});
after(async () => { await db?.stop(); });

const person = (name: string) => provisionUser(db.appPool, { subject: `mock|${name}`, email: `${name}@example.test`, displayName: name });
const removeAccount = (userId: string) => withUser(db.appPool, userId, (client) => deleteAccount(client));
const refusedWith = (code: string) => (error: unknown) => error instanceof AccountDeletionError && error.code === code;
const exists = async (userId: string) => (await db.admin.query("SELECT 1 FROM app.users WHERE id = $1", [userId])).rowCount === 1;
const session = (sub: string, sid: string): SessionData => ({ user: { sub }, tokenSet: { accessToken: "", expiresAt: Math.floor(Date.now() / 1000) + 3600 }, internal: { sid, createdAt: Math.floor(Date.now() / 1000) } });

async function join(owner: string, organizationId: string, userId: string, email: string, role: "admin" | "member" = "member"): Promise<void> {
  const { token } = await withOrganization(db.appPool, { userId: owner, organizationId }, (client) => createInvitation(client, { email, role }));
  assert.equal(await acceptInvitation(db.appPool, userId, token), organizationId);
}

test("deleting an account removes the person everywhere and leaves the firm its data", async () => {
  const [owner, leaver] = [await person("vlasnik"), await person("odlazi")];
  const org = await createOrganization(db.appPool, owner, "Salon");
  await join(owner, org, leaver, "odlazi@example.test", "admin");
  await withOrganization(db.appPool, { userId: leaver, organizationId: org }, (client) => addKnowledge(client, { question: "Radno vreme?", answer: "9 do 17" }));
  await store.set("leaver-laptop", session("mock|odlazi", "sid-1"));
  await store.set("leaver-phone", session("mock|odlazi", "sid-2"));
  await store.set("owner-laptop", session("mock|vlasnik", "sid-3"));

  await removeAccount(leaver);

  assert.equal(await exists(leaver), false);
  assert.equal(await store.get("leaver-laptop"), null);
  assert.equal(await store.get("leaver-phone"), null);
  assert.ok(await store.get("owner-laptop"), "other people's sessions remain");
  const entries = await withOrganization(db.appPool, { userId: owner, organizationId: org }, (client) => listKnowledge(client));
  assert.deepEqual(entries.map(({ question }) => question), ["Radno vreme?"], "the firm keeps what was entered for it");

  const log = await withOrganization(db.appPool, { userId: owner, organizationId: org }, (client) => getAuditLog(client));
  assert.ok(log.some(({ action, target }) => action === "member.leave" && target === leaver), "the firm sees that a member left");
  assert.ok(log.filter(({ action }) => action === "member.leave" || action === "invitation.accept").every(({ actorName }) => actorName === null), "without the person's name");

  // No table may still hold the address or the name, except the identity waiting for removal at the provider.
  const { rows: tables } = await db.admin.query<{ name: string }>("SELECT tablename AS name FROM pg_tables WHERE schemaname = 'app' AND tablename <> 'identity_deletions'");
  for (const { name } of tables) {
    assert.equal((await db.admin.query(`SELECT 1 FROM app.${name} t WHERE to_jsonb(t)::text ILIKE '%odlazi%'`)).rowCount, 0, `app.${name} still names the person`);
  }
  assert.deepEqual((await db.admin.query("SELECT organization_id, actor_user_id, target FROM app.audit_events WHERE action = 'account.delete'")).rows, [{ organization_id: null, actor_user_id: null, target: leaver }]);
  await db.admin.query("DELETE FROM app.identity_deletions");
});

test("the only owner of a firm is refused and nothing changes; after another owner is set the account can go", async () => {
  const [owner, colleague] = [await person("jedini"), await person("kolega")];
  const org = await createOrganization(db.appPool, owner, "Ordinacija");
  await join(owner, org, colleague, "kolega@example.test");
  await store.set("sole-owner", session("mock|jedini", "sid-4"));
  assert.deepEqual(await withUser(db.appPool, owner, (client) => listSoleOwnerships(client)), [{ organizationId: org, organizationName: "Ordinacija" }]);
  assert.deepEqual(await withUser(db.appPool, colleague, (client) => listSoleOwnerships(client)), [], "a member blocks nothing");

  await assert.rejects(removeAccount(owner), refusedWith("last_owner"));
  assert.ok(await exists(owner));
  assert.ok(await store.get("sole-owner"), "a refusal does not sign the person out");
  assert.equal(await countIdentityDeletions(db.appPool), 0);

  await withOrganization(db.appPool, { userId: owner, organizationId: org }, (client) => changeMemberRole(client, colleague, "owner"));
  assert.deepEqual(await withUser(db.appPool, owner, (client) => listSoleOwnerships(client)), []);
  await removeAccount(owner);
  assert.equal(await exists(owner), false);
  assert.deepEqual((await db.admin.query("SELECT user_id, role FROM app.memberships WHERE organization_id = $1", [org])).rows, [{ user_id: colleague, role: "owner" }]);
  await db.admin.query("DELETE FROM app.identity_deletions");
});

test("two owners deleting their accounts at once never leave a firm without an owner", async () => {
  for (let round = 0; round < 5; round += 1) {
    const [first, second] = [await person(`prvi${round}`), await person(`drugi${round}`)];
    const org = await createOrganization(db.appPool, first, `Firma ${round}`);
    await join(first, org, second, `drugi${round}@example.test`, "admin");
    await withOrganization(db.appPool, { userId: first, organizationId: org }, (client) => changeMemberRole(client, second, "owner"));
    const results = await Promise.allSettled([removeAccount(first), removeAccount(second)]);
    assert.deepEqual(results.map(({ status }) => status).sort(), ["fulfilled", "rejected"]);
    const refused = results.find((result) => result.status === "rejected") as PromiseRejectedResult;
    assert.ok(refusedWith("last_owner")(refused.reason));
    assert.equal((await db.admin.query("SELECT 1 FROM app.memberships WHERE organization_id = $1 AND role = 'owner'", [org])).rowCount, 1);
  }
  await db.admin.query("DELETE FROM app.identity_deletions");
});

test("accepting an invitation while the account is being deleted leaves no membership behind", async () => {
  const owner = await person("domacin");
  const org = await createOrganization(db.appPool, owner, "Domaćin");
  for (let round = 0; round < 5; round += 1) {
    const guest = await person(`gost${round}`);
    const { token } = await withOrganization(db.appPool, { userId: owner, organizationId: org }, (client) => createInvitation(client, { email: `gost${round}@example.test`, role: "member" }));
    const [accepted, removed] = await Promise.allSettled([acceptInvitation(db.appPool, guest, token), removeAccount(guest)]);
    // Either order is fine, and a retry is allowed; a half-deleted person is not.
    if (removed.status === "rejected") assert.ok(refusedWith("memberships_changed")(removed.reason), String(removed.reason));
    assert.equal(await exists(guest), removed.status === "rejected");
    if (removed.status === "fulfilled") assert.equal((await db.admin.query("SELECT 1 FROM app.memberships WHERE user_id = $1", [guest])).rowCount, 0, accepted.status);
  }
  await db.admin.query("DELETE FROM app.identity_deletions");
});

test("without a user context nothing is listed or deleted, and a deleted person cannot repeat it", async () => {
  assert.deepEqual((await db.appPool.query("SELECT * FROM app.my_sole_ownerships()")).rows, []);
  await assert.rejects(db.appPool.query("SELECT app.delete_account()"), /user_required/);
  const gone = await person("jednom");
  await removeAccount(gone);
  await assert.rejects(removeAccount(gone), refusedWith("user_required"));
  await db.admin.query("DELETE FROM app.identity_deletions");
});

test("identities wait until removed, failed ones go to the back, and a returning person keeps theirs", async () => {
  for (const name of ["a", "b", "vraca-se"]) await removeAccount(await person(name));
  await db.admin.query("UPDATE app.identity_deletions SET requested_at = now() - interval '1 hour' WHERE subject = 'mock|a'");
  await person("vraca-se");
  assert.deepEqual(await claimIdentityDeletions(db.appPool, 1), ["mock|a"]);
  assert.deepEqual(await claimIdentityDeletions(db.appPool, 1), ["mock|b"], "one that was tried waits behind the rest");
  assert.equal(await countIdentityDeletions(db.appPool), 2, "the returning person's identity is no longer waiting");
  await finishIdentityDeletion(db.appPool, "mock|b");
  assert.deepEqual(await claimIdentityDeletions(db.appPool, 100), ["mock|a"]);
  await finishIdentityDeletion(db.appPool, "mock|a");
  assert.equal(await countIdentityDeletions(db.appPool), 0);
  for (const batch of [0, 101, null]) await assert.rejects(db.appPool.query("SELECT * FROM app.claim_identity_deletions($1)", [batch]), /invalid_batch_size/);
  await assert.rejects(db.appPool.query("SELECT * FROM app.identity_deletions"), /permission denied/);
});
