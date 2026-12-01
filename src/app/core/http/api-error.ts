import { HttpErrorResponse } from '@angular/common/http';

/**
 * Extracts a human-readable message from a failed API call.
 *
 * The backend answers with three shapes (see docs/festanabApi.md, "The wire contract"):
 * `{ error: { message } }` from the global error handler, `{ message }` from controllers and
 * `{ error: "..." }` from the token middleware. Anything else falls back to `fallback`.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) return fallback;

    const body = error.error;
    if (!body || typeof body !== 'object') return fallback;

    if (typeof body.error?.message === 'string') return body.error.message;
    if (typeof body.message === 'string') return body.message;
    if (typeof body.error === 'string') return body.error;

    return fallback;
}
