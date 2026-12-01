import { Injectable, Signal, computed, signal } from '@angular/core';

/** Reference counter behind the global overlay; driven by `AuthInterceptor`. */
@Injectable({
    providedIn: 'root'
})
export class LoadingService {
    private readonly pending = signal(0);

    readonly isLoading: Signal<boolean> = computed(() => this.pending() > 0);

    show(): void {
        this.pending.update((count) => count + 1);
    }

    hide(): void {
        this.pending.update((count) => count - 1);
    }
}
