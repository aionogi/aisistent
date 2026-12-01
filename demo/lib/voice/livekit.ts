import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import type { VoiceConfig } from "./config.ts";

/**
 * LiveKit, the only code that knows the audio provider. A test call is a
 * LiveKit room named after the voice session; the browser joins it with a
 * short-lived token, and the token asks LiveKit to send the voice worker in.
 */

export const TEST_CALL_ROOM_PREFIX = "test-call-";

export function testCallRoom(sessionId: string): string {
  return `${TEST_CALL_ROOM_PREFIX}${sessionId}`;
}

/** A 10-minute token that lets one person join one test-call room and dispatches the voice worker to it. */
export async function testCallToken(config: VoiceConfig, input: { sessionId: string; identity: string; name: string }): Promise<string> {
  const token = new AccessToken(config.apiKey, config.apiSecret, { identity: input.identity, name: input.name, ttl: "10m" });
  token.addGrant({ roomJoin: true, room: testCallRoom(input.sessionId), canPublish: true, canSubscribe: true, canPublishData: true });
  token.roomConfig = new RoomConfiguration({ agents: [new RoomAgentDispatch({ agentName: config.agentName })] });
  return token.toJwt();
}
