/**
 * The per-request Content-Security-Policy. Next.js reads the nonce from the
 * request header and applies it to its own scripts (see proxy.ts).
 *
 * Production allows no inline styles: style attributes are blocked and only
 * <style> elements carrying the nonce apply, so components set dynamic sizes
 * through the CSSOM (see components/ProgressFill.tsx) and fixed ones in CSS.
 * Development keeps 'unsafe-inline' for styles and 'unsafe-eval' for scripts,
 * which the Next.js dev overlay and hot reloading need.
 * `reportingOrigin` is the error-reporting host, when one is configured.
 * `frameAncestors` is set only for a firm's website chat (app/chat): this
 * site itself (the firm's preview page) and the websites the firm listed may
 * frame it. Null, for every other page, refuses framing.
 */
export function contentSecurityPolicy(nonce: string, development: boolean, reportingOrigin?: string | null, frameAncestors?: readonly string[] | null, connectOrigins: readonly string[] = []): string {
  // The voice test call's LiveKit project (lib/voice/config.ts); exact origins only.
  const connect = connectOrigins.filter((origin) => /^(?:wss|https|ws|http):\/\/[a-z0-9.-]{1,253}(?::\d{1,5})?$/.test(origin));
  // Only exact https origins (normalized by lib/site-chat/policy.ts and checked again in the database) reach the header.
  const ancestors = (frameAncestors ?? []).filter((origin) => /^https:\/\/[a-z0-9.-]{1,253}$/.test(origin));
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    development ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    ["connect-src 'self'", ...(reportingOrigin ? [reportingOrigin] : []), ...connect].join(" "),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    frameAncestors ? ["frame-ancestors 'self'", ...ancestors].join(" ") : "frame-ancestors 'none'",
    ...(development ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
