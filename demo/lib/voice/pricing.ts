import { costMicrodollars, type ProviderUsage } from "../assistant/pricing.ts";

/**
 * Estimated cost of one test call, for the server's daily spending limit.
 * Speech rates are list prices found on 2026-11-30 (docs/research/
 * telephony-serbia.md): Soniox real-time speech-to-text at $0.12 an hour, and
 * Azure neural text-to-speech counted at $16 per million characters, a
 * deliberately high figure. Check both price lists when choosing providers;
 * the providers' own bills are authoritative.
 */
const STT_MICRODOLLARS_PER_SECOND = 34; // $0.12 an hour, rounded up
const TTS_MICRODOLLARS_PER_CHARACTER = 16;

export type VoiceUsage = ProviderUsage & { sttSeconds: number; ttsCharacters: number };

export function voiceCostMicrodollars(model: string, usage: VoiceUsage): number {
  return costMicrodollars(model, usage) + Math.ceil(usage.sttSeconds * STT_MICRODOLLARS_PER_SECOND) + usage.ttsCharacters * TTS_MICRODOLLARS_PER_CHARACTER;
}
