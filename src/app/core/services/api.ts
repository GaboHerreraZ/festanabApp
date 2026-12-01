import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_LOADING } from '../http/skip-loading';

/** Every successful API response is wrapped as `{ data: ... }`. */
export interface Envelope<T> {
    data: T;
}

export type QueryParams = HttpParams | Record<string, string | number | boolean | readonly (string | number | boolean)[]>;

export interface RequestOptions {
    params?: QueryParams;
    headers?: HttpHeaders | Record<string, string | string[]>;
    /** Keep the global overlay hidden for this request (background refreshes). */
    skipLoading?: boolean;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Thin typed wrapper over HttpClient for `environment.festanabApi`.
 * The `{ data }` envelope is removed here, so `T` is the payload the caller actually uses.
 * HTTP failures surface on the `error` channel (the interceptor does not swallow them).
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
    private readonly http = inject(HttpClient);
    private readonly baseUrl = environment.festanabApi;

    get<T>(endpoint: string, options?: RequestOptions): Observable<T> {
        return this.request<T>('GET', endpoint, undefined, options);
    }

    post<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
        return this.request<T>('POST', endpoint, body, options);
    }

    put<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
        return this.request<T>('PUT', endpoint, body, options);
    }

    patch<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
        return this.request<T>('PATCH', endpoint, body, options);
    }

    delete<T>(endpoint: string, options?: RequestOptions): Observable<T> {
        return this.request<T>('DELETE', endpoint, undefined, options);
    }

    private request<T>(method: Method, endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
        const context = new HttpContext().set(SKIP_LOADING, options?.skipLoading ?? false);

        return (
            this.http
                .request<Envelope<T> | null>(method, `${this.baseUrl}/${endpoint}`, { body, params: options?.params, headers: options?.headers, context })
                // A 204 (e.g. delete payment-receipt) has no body, hence the null guard.
                .pipe(map((res) => (res ? res.data : (undefined as T))))
        );
    }
}
