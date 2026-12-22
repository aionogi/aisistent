import type { Pool, PoolClient } from "pg";

/**
 * Deleting the signed-in user's own account (migration 0014). Functions that
 * take a PoolClient run inside withUser(): the database resolves the user from
 * that context and applies every rule itself.
 */

export type AccountDeletionErrorCode = "user_required" | "last_owner" | "memberships_changed";

const KNOWN_CODES = new Set<string>(["user_required", "last_owner", "memberships_changed"]);

export class AccountDeletionError extends Error {
  readonly code: AccountDeletionErrorCode;
  constructor(code: AccountDeletionErrorCode) {
    super(code);
    this.name = "AccountDeletionError";
    this.code = code;
  }
}

export type SoleOwnership = { organizationId: string; organizationName: string };

/** Organizations that would have no owner without this user; the account cannot be deleted while there are any. */
export async function listSoleOwnerships(client: PoolClient): Promise<SoleOwnership[]> {
  const { rows } = await client.query<SoleOwnership>(
    `SELECT organization_id AS "organizationId", organization_name AS "organizationName" FROM app.my_sole_ownerships()`,
  );
  return rows;
}

/** Permanently deletes the user, their memberships and sessions, and queues their sign-in identity for removal. */
export async function deleteAccount(client: PoolClient): Promise<void> {
  try {
    await client.query("SELECT app.delete_account()");
  } catch (error) {
    const message = (error as Error).message;
    if (KNOWN_CODES.has(message)) throw new AccountDeletionError(message as AccountDeletionErrorCode);
    throw error;
  }
}

/** Identities waiting to be removed at the provider; those whose owner has signed in again are dropped first. */
export async function claimIdentityDeletions(pool: Pool, batchSize: number): Promise<string[]> {
  const { rows } = await pool.query<{ subject: string }>("SELECT subject FROM app.claim_identity_deletions($1) AS subject", [batchSize]);
  return rows.map(({ subject }) => subject);
}

export async function finishIdentityDeletion(pool: Pool, subject: string): Promise<void> {
  await pool.query("SELECT app.finish_identity_deletion($1)", [subject]);
}

export async function countIdentityDeletions(pool: Pool): Promise<number> {
  const { rows } = await pool.query<{ waiting: number }>("SELECT app.count_identity_deletions() AS waiting");
  return rows[0].waiting;
}
