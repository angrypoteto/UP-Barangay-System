/**
 * Extracts a human-readable message from an unknown thrown value.
 *
 * `catch` bindings are `unknown`, and a thrown value need not be an Error --
 * Supabase rejects with plain objects, and any code can `throw 'string'`.
 */
export function errorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return fallback;
}
