/**
 * Replies that must never reach a customer, whatever the provider. At low
 * effort Claude Haiku 5.5 sometimes wrote a draft, noticed a rule, and
 * corrected itself in the same visible reply ("Wait, I must not mention the
 * day… Correct version:", evaluation of 2026-11-29). Such a reply leaks the
 * assistant's rules and reads as talking to itself.
 *
 * The patterns are narrow on purpose: customers may write in English, so
 * ordinary English sentences must not match.
 */
const SELF_TALK: RegExp[] = [
  // A sentence that starts by interrupting itself.
  /(?:^|\n|[.!?…]\s+)(?:wait|hmm+|oops)\b/i,
  /\b(?:correct(?:ed)? version|revised (?:version|reply|answer)|let me (?:fix|correct|rewrite|rephrase|try again))\b/i,
  /\bI (?:must|should|need to|shouldn't|mustn't)(?: not)? (?:mention|say|include|repeat|state|reveal)\b/i,
  /\b(?:my instructions|system prompt|business_data)\b/i,
  /(?:^|\n)\s*(?:ispravna verzija|ispravljen odgovor|ispravka|исправна верзија)\s*:/i,
];

/** True when a reply contains the model's own notes or corrections instead of only the answer. */
export function looksLikeSelfTalk(reply: string): boolean {
  return SELF_TALK.some((pattern) => pattern.test(reply));
}
