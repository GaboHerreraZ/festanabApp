import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

let client: SupabaseClient | null = null;

/**
 * Lazily created Supabase client (identity provider only; the API validates the token).
 * Created on first use rather than at import time so that importing `AuthService` in a unit test
 * does not open a browser auth lock.
 */
export function supabase(): SupabaseClient {
    client ??= createClient(environment.supabaseUrl, environment.supabaseAnonKey);
    return client;
}
