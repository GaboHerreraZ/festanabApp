import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { supabase } from '../lib/supabase.client';

@Injectable({ providedIn: 'root' })
export class AuthService {
    private _token = signal<string | null>(null);

    private readonly destroyRef = inject(DestroyRef);

    readonly sessionReady: Promise<void>;

    constructor() {
        this.sessionReady = this.restoreSession();
        this.listenToAuthChanges();
    }

    async signIn(email: string, password: string) {
        const { data, error } = await supabase().auth.signInWithPassword({ email, password });
        if (error) throw error;
        this._token.set(data.session?.access_token ?? null);
    }

    private async restoreSession(): Promise<void> {
        const { data } = await supabase().auth.getSession();
        this._token.set(data.session?.access_token ?? null);
    }

    private listenToAuthChanges() {
        const { data } = supabase().auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                this._token.set(session?.access_token ?? null);
            } else if (event === 'SIGNED_OUT') {
                this._token.set(null);
            }
        });
        this.destroyRef.onDestroy(() => data.subscription.unsubscribe());
    }

    readonly accessToken = computed(() => this._token());

    async logout() {
        await supabase().auth.signOut();
        this._token.set(null);
    }
}
