import { createHash, timingSafeEqual } from "node:crypto";
import type { VoiceConfig } from "./config.ts";

/** True when the request carries `Authorization: Bearer <VOICE_AGENT_SECRET>`; compared in constant time. */
export function workerAuthorized(request: Request, config: Pick<VoiceConfig, "agentSecret">): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${config.agentSecret}`));
}
