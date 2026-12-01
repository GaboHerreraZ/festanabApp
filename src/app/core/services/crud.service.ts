import { inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { ApiService } from './api';

/** Everything a list screen needs from its backend; page services implement it via `CrudService`. */
export interface CrudApi<T extends { _id?: string }> {
    list(): Observable<T[]>;
    /** Create when `_id` is empty, update otherwise (the API's `add-edit-*` routes). */
    save(entity: T): Observable<T>;
    remove(id: string): Observable<unknown>;
    search(term: string): Observable<T[]>;
}

export interface CrudRoutes {
    list: string;
    save: string;
    /** Omit when the backend has no delete route (inventory). */
    remove?: string;
    /** `GET <search>/<encoded term>`. */
    search?: string;
}

/**
 * Base for the catalog-style services (customers, employees, products, modules, service types):
 * one `add-edit-*` endpoint keyed by `_id`, a list, an optional delete and an optional name search.
 * `fields` is the payload whitelist, which is also what turns `_id: ''` into "create".
 */
export abstract class CrudService<T extends { _id?: string }> implements CrudApi<T> {
    protected readonly api = inject(ApiService);

    protected abstract readonly routes: CrudRoutes;

    protected abstract readonly fields: readonly (keyof T & string)[];

    list(): Observable<T[]> {
        return this.api.get<T[]>(this.routes.list);
    }

    save(entity: T): Observable<T> {
        const payload: Record<string, unknown> = { _id: entity._id || undefined };
        for (const field of this.fields) payload[field] = entity[field];
        return this.api.post<T>(this.routes.save, payload);
    }

    remove(id: string): Observable<unknown> {
        if (!this.routes.remove) return throwError(() => new Error(`${this.constructor.name}: the API has no delete route`));
        return this.api.delete<unknown>(`${this.routes.remove}/${id}`);
    }

    search(term: string): Observable<T[]> {
        if (!this.routes.search) return throwError(() => new Error(`${this.constructor.name}: the API has no search route`));
        return this.api.get<T[]>(`${this.routes.search}/${encodeURIComponent(term)}`);
    }
}
