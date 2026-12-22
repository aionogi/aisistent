const UNDEFINED_FUNCTION = "42883";

/**
 * A deployment can run before its migration is applied: Vercel deploys a merge
 * at once, while migrations are run from a trusted computer. Work that needs a
 * new database function gives `fallback` until then; other errors are rethrown.
 */
export async function untilMigrated<T, F>(work: Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await work;
  } catch (error) {
    if ((error as { code?: unknown }).code === UNDEFINED_FUNCTION) return fallback;
    throw error;
  }
}
