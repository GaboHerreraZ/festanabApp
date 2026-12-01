import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';

/**
 * Guards the authenticated shell. Waits for the Supabase session restore that `AuthService` starts
 * on construction (once per app load) and relies on `onAuthStateChange` for later changes.
 */
export const AuthGuard: CanActivateFn = async () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    await authService.sessionReady;

    return authService.accessToken() ? true : router.createUrlTree(['/auth/login']);
};
