import { HttpContextToken } from '@angular/common/http';

/** Set on a request's HttpContext to keep the global overlay from showing for it. */
export const SKIP_LOADING = new HttpContextToken<boolean>(() => false);
