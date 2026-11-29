/**
 * Replies that must never reach a customer, whatever the provider. At low
 * effort Claude Haiku 5.5 sometimes wrote a draft, noticed a rule, and
 * corrected itself in the same visible reply ("Wait, I must not mention the
 * day… Correct version:", evaluation of 2026-11-29). Such a reply leaks the
 * assistant's rules and reads as talking to itself.
 *
 * The patterns are narrow on purpose: customers may write in English, so
 * ordinary English sentences must not match.
 *
 * The instructions are in English, and once (evaluation of 2026-11-29) a
 * Serbian question got a whole reply in English. A reply in English to a
 * customer who clearly did not write in English is treated the same way.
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

const ENGLISH_WORDS = /\b(?:the|is|are|and|you|your|we|our|can|could|would|will|which|within|have|has|please|thank|thanks|for|with|this|that|tomorrow|name|phone|number|request|team|working|hours)\b/gi;
// Diacritics, Cyrillic, or common words of Serbian and its neighbours that English does not use.
const NOT_ENGLISH = /[čćšđžČĆŠĐŽ\u0400-\u04FF]|\b(?:da|li|je|su|za|u|na|sa|ili|može|moze|mogu|sutra|danas|radite|imate|koliko|kada|gde|hvala|molim|termin|cena|ne|nije|šta|sta)\b/i;

/** True when a reply is written in English: several distinct English words and nothing that English lacks. */
export function looksEnglish(text: string): boolean {
  if (/[čćšđžČĆŠĐŽ\u0400-\u04FF]/.test(text)) return false;
  const words = text.match(/\p{L}+/gu) ?? [];
  const english = (text.match(ENGLISH_WORDS) ?? []).map((word) => word.toLowerCase());
  return words.length >= 4 && new Set(english).size >= 3 && english.length / words.length >= 0.2;
}

/** True when the customer clearly did not write in English but the reply is in English. */
export function answersInEnglish(customerMessage: string, reply: string): boolean {
  const customerUsesEnglish = (customerMessage.match(ENGLISH_WORDS) ?? []).length > 0;
  return NOT_ENGLISH.test(customerMessage) && !customerUsesEnglish && looksEnglish(reply);
}

/** A reply that must not be shown: the model talking to itself, or English to a customer who did not write in English. */
export function unusableReply(customerMessage: string, reply: string): boolean {
  return looksLikeSelfTalk(reply) || answersInEnglish(customerMessage, reply);
}
