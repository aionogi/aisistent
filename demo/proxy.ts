import { NextResponse, type NextRequest } from "next/server";
import { getAuth0 } from "./lib/auth/auth0.ts";
import { getPool } from "./lib/db/pool.ts";
import { siteChatFrameOrigins } from "./lib/db/site-chat.ts";
import { reportingOrigin } from "./lib/observability/reporting.ts";
import { checkRateLimit, clientIdentity, limitMessage, requestOperation } from "./lib/operations/rate-limits.ts";
import { contentSecurityPolicy } from "./lib/security/content-security-policy.ts";
import { livekitOrigins, voiceConfig } from "./lib/voice/config.ts";
import { forgetOrganizationCookie } from "./lib/workspace/entry.ts";

/**
 * Runs before every page and auth route:
 * 1. Auth0's middleware serves /auth/* (login, callback, logout, back-channel
 *    logout) and rolls the server-side session on other requests.
 * 2. A per-request Content-Security-Policy with a nonce (see
 *    lib/security/content-security-policy.ts). Next.js reads the nonce from
 *    the request header and applies it to its own scripts, which is why every
 *    page renders dynamically (see app/layout.tsx).
 * 3. A firm's website chat (/chat/<widget id>/) may be framed by the websites
 *    the firm listed, and runs without the identity SDK: visitors have no
 *    accounts, and the page sets no cookies.
 */
const SITE_CHAT_PATH = /^\/chat\/([0-9a-f]{20})\/?$/;

async function frameAncestors(pathname: string): Promise<string[] | null> {
  const widget = SITE_CHAT_PATH.exec(pathname)?.[1];
  const pool = widget ? getPool() : null;
  if (!widget || !pool) return null;
  try {
    return await siteChatFrameOrigins(pool, widget);
  } catch {
    // Without the list the page cannot be framed, which fails closed.
    return null;
  }
}

/** The voice test call connects the browser to LiveKit; only when voice is configured. */
function voiceOrigins(): string[] {
  const voice = voiceConfig();
  return voice ? livekitOrigins(voice) : [];
}

export async function proxy(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const siteChat = request.nextUrl.pathname.startsWith("/chat/");
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
    reportingOrigin(process.env.NEXT_PUBLIC_SENTRY_DSN),
    siteChat ? await frameAncestors(request.nextUrl.pathname) : null,
    voiceOrigins(),
  );

  // Every POST is covered, including native form submissions without Next-Action.
  // Budgets run before the identity SDK and do not trust prefetch headers.
  const operation = requestOperation(request.nextUrl.pathname, request.method);
  const pool = getPool();
  if (operation && pool) {
    const result = await checkRateLimit(pool, operation, clientIdentity(request.headers), requestId);
    if (!result.allowed) {
      return new NextResponse(limitMessage(result), {
        status: result.status,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": String(result.retryAfterSeconds), "x-request-id": requestId, "Content-Security-Policy": policy },
      });
    }
  }

  const auth0 = siteChat ? null : getAuth0();
  const authResponse = auth0 ? await auth0.middleware(request) : null;
  // Auth routes answer directly (redirects, logout, 204s); pass them through unchanged.
  if (authResponse && authResponse.headers.get("x-middleware-next") !== "1") {
    authResponse.headers.set("x-request-id", requestId);
    authResponse.headers.set("Cache-Control", "no-store");
    // Signing out also forgets which organization this device opened last.
    // Compared without the trailing slash, as the identity SDK matches its routes (`trailingSlash: true`).
    if (request.nextUrl.pathname.replace(/\/+$/, "") === "/auth/logout") authResponse.headers.append("set-cookie", forgetOrganizationCookie(request.nextUrl.protocol === "https:"));
    return authResponse;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("x-request-id", requestId);
  // Keep the session cookie Auth0 refreshed while rolling the session.
  for (const cookie of authResponse?.headers.getSetCookie() ?? []) response.headers.append("set-cookie", cookie);
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|icon.svg|favicon.ico|apple-icon.png|widget.js).*)"],
};
