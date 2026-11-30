import type { Pool, PoolClient } from "pg";
import type { CustomerRequest } from "../assistant/requests.ts";

/**
 * Requests for the team (migration 0012). Reads and status changes run inside
 * withOrganization(); recording runs through the website chat's token or an
 * editor's test conversation.
 */

export type RequestKind = CustomerRequest["kind"];
export type RequestStatus = "open" | "done";

export type StoredRequest = {
  id: string;
  conversationId: string;
  kind: RequestKind;
  customerName: string;
  customerPhone: string;
  details: string;
  preferredTime: string | null;
  status: RequestStatus;
  createdAt: Date;
  handledAt: Date | null;
};

const COLUMNS = `id, conversation_id AS "conversationId", kind, customer_name AS "customerName", customer_phone AS "customerPhone",
  details, preferred_time AS "preferredTime", status, created_at AS "createdAt", handled_at AS "handledAt"`;

/** The current organization's requests, open ones first, newest first. */
export async function listRequests(client: PoolClient, limit = 200): Promise<StoredRequest[]> {
  const { rows } = await client.query<StoredRequest>(
    `SELECT ${COLUMNS} FROM app.customer_requests WHERE organization_id = app.current_organization_id()
     ORDER BY status = 'done', created_at DESC, id LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)],
  );
  return rows;
}

export async function countOpenRequests(client: PoolClient): Promise<number> {
  const { rows } = await client.query<{ total: number }>("SELECT count(*)::int AS total FROM app.customer_requests WHERE organization_id = app.current_organization_id() AND status = 'open'");
  return rows[0].total;
}

/** Marks a request done or open again (any member); false when nothing changed. */
export async function setRequestStatus(client: PoolClient, requestId: string, status: RequestStatus): Promise<boolean> {
  const { rows } = await client.query<{ changed: boolean }>("SELECT app.set_request_status($1, $2) AS changed", [requestId, status]);
  return rows[0]?.changed === true;
}

/** Records the request of a website visitor's conversation. */
export async function recordSiteChatRequest(pool: Pool | PoolClient, publicId: string, tokenHash: Buffer, request: CustomerRequest): Promise<void> {
  await pool.query("SELECT app.site_chat_record_request($1, $2, $3)", [publicId, tokenHash, JSON.stringify(request)]);
}

/** Records the request of a test conversation of the current organization (owners and admins). */
export async function recordTestRequest(client: PoolClient, conversationId: string, request: CustomerRequest): Promise<void> {
  await client.query("SELECT app.record_test_request($1, $2)", [conversationId, JSON.stringify(request)]);
}
