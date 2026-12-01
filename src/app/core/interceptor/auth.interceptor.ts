import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { defer, finalize, from, switchMap } from 'rxjs';
import { AuthService } from '../services/auth';
import { LoadingService } from '../../shared/services/loading.service';
import { SKIP_LOADING } from '../http/skip-loading';

/**
 * Waits for the Supabase session, attaches the bearer token and drives the global loading
 * counter. Errors are propagated untouched so subscribers get them on `error`, not `next`.
 */
export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const loadingService = inject(LoadingService);
    const skipLoading = req.context.get(SKIP_LOADING);

    return defer(() => {
        if (!skipLoading) loadingService.show();

        return from(authService.sessionReady).pipe(
            switchMap(() => {
                const token = authService.accessToken();
                return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
            }),
            finalize(() => {
                if (!skipLoading) loadingService.hide();
            })
        );
    });
};
