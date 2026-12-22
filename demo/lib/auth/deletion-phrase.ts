/** What a person repeats to confirm deleting their account: their address, or fixed words when the provider gave none. */
export function deletionPhrase(email: string | null): string {
  return email?.trim() || "obrisi nalog";
}

/** Ignores letter case and outer spaces, which phone keyboards add on their own. */
export function matchesDeletionPhrase(typed: string, phrase: string): boolean {
  return typed.trim().toLowerCase() === phrase.toLowerCase();
}
