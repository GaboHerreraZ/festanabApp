import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { combineLatest, filter, Observable, startWith, switchMap } from 'rxjs';

/**
 * A signal that re-fetches whenever the id signal changes or `refresh$` emits, and skips empty ids.
 * Must be called in an injection context (field initializer or constructor): it relies on
 * `toObservable` / `toSignal` for the lifetime of the subscription.
 */
export function refreshable<T>(id: Signal<string | undefined | null>, refresh$: Observable<unknown>, fetch: (id: string) => Observable<T>, initialValue: T): Signal<T> {
    const stream$ = combineLatest([toObservable(id), refresh$.pipe(startWith(undefined))]).pipe(
        filter((pair): pair is [string, unknown] => !!pair[0]),
        switchMap(([currentId]) => fetch(currentId))
    );
    return toSignal(stream$, { initialValue });
}
