import type { Pool } from "pg";
import { claimIdentityDeletions, countIdentityDeletions, finishIdentityDeletion } from "../db/account-deletion.ts";

/**
 * Removes the sign-in identity (email, password, second factors) of deleted
 * accounts through Auth0's Management API; the only code that calls it. Off
 * until AUTH0_MANAGEMENT_CLIENT_ID and AUTH0_MANAGEMENT_CLIENT_SECRET are set.
 * They belong to their own machine-to-machine application, whose only
 * permission is `delete:users`, never to the application people sign in with.
 */

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const TIMEOUT_MS = 5_000;
const BATCH_SIZE = 20;

export type IdentityDeletionConfig = { clientId: string; clientSecret: string; audience: string; tokenUrl: string; usersUrl: string };
export type IdentityDeletionFailure = "credentials_rejected" | "rate_limited" | "provider_error" | "unreachable";
export type IdentityDeletionResult = { identities: number; identitiesWaiting: number };

/** Carries only a fixed code: it reaches logs and error reporting, so never a subject or the provider's reply. */
export class IdentityDeletionError extends Error {
  readonly code: IdentityDeletionFailure;
  constructor(code: IdentityDeletionFailure) {
    super(code);
    this.name = "IdentityDeletionError";
    this.code = code;
  }
}

export function identityDeletionConfig(env: Record<string, string | undefined> = process.env): IdentityDeletionConfig | null {
  const clientId = env.AUTH0_MANAGEMENT_CLIENT_ID?.trim();
  const clientSecret = env.AUTH0_MANAGEMENT_CLIENT_SECRET?.trim();
  const domain = env.AUTH0_DOMAIN?.trim();
  if (!clientId || !clientSecret || !domain) return null;
  try {
    const base = new URL(/^https?:\/\//i.test(domain) ? domain : `https://${domain}`);
    // Plain HTTP only for a stand-in provider on this computer, never in production.
    const local = base.protocol === "http:" && LOOPBACK_HOSTS.has(base.hostname) && env.NODE_ENV !== "production";
    if (base.protocol !== "https:" && !local) return null;
    return { clientId, clientSecret, audience: `${base.origin}/api/v2/`, tokenUrl: `${base.origin}/oauth/token`, usersUrl: `${base.origin}/api/v2/users/` };
  } catch {
    return null;
  }
}

function failureFor(status: number): IdentityDeletionFailure {
  if (status === 401 || status === 403) return "credentials_rejected";
  return status === 429 ? "rate_limited" : "provider_error";
}

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    // A redirect would carry the credentials to another address.
    return await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new IdentityDeletionError("unreachable");
  }
}

async function managementToken(config: IdentityDeletionConfig): Promise<string> {
  const response = await send(config.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", client_id: config.clientId, client_secret: config.clientSecret, audience: config.audience }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new IdentityDeletionError(failureFor(response.status));
  }
  const { access_token: token } = await response.json().catch(() => ({})) as { access_token?: unknown };
  if (typeof token !== "string" || !token) throw new IdentityDeletionError("provider_error");
  return token;
}

/** An identity that is already gone counts as removed, so a repeated request is harmless. */
async function removeIdentity(config: IdentityDeletionConfig, token: string, subject: string): Promise<void> {
  const response = await send(`${config.usersUrl}${encodeURIComponent(subject)}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
  await response.body?.cancel();
  if (!response.ok && response.status !== 404) throw new IdentityDeletionError(failureFor(response.status));
}

/**
 * Removes waiting identities at the provider: right after an account is
 * deleted, and again in the daily job for any that failed or were queued
 * before this was configured. One failure does not hold back the others; a
 * rejected credential or an unreachable provider ends the run.
 */
export async function processIdentityDeletions(pool: Pool, config: IdentityDeletionConfig | null = identityDeletionConfig()): Promise<IdentityDeletionResult> {
  let identities = 0;
  let failure: IdentityDeletionError | undefined;
  const subjects = config ? await claimIdentityDeletions(pool, BATCH_SIZE) : [];
  if (config && subjects.length > 0) {
    const token = await managementToken(config);
    for (const subject of subjects) {
      try {
        await removeIdentity(config, token, subject);
      } catch (error) {
        if (!(error instanceof IdentityDeletionError)) throw error;
        failure = error;
        if (error.code !== "provider_error") break;
        continue;
      }
      await finishIdentityDeletion(pool, subject);
      identities += 1;
    }
  }
  if (failure) throw failure;
  return { identities, identitiesWaiting: await countIdentityDeletions(pool) };
}
