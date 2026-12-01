import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../services/auth';
import { LoadingService } from '../../shared/services/loading.service';
import { SKIP_LOADING } from '../http/skip-loading';
import { AuthInterceptor } from './auth.interceptor';

describe('AuthInterceptor', () => {
    let http: HttpClient;
    let backend: HttpTestingController;
    let loading: LoadingService;
    let token: string | null;

    beforeEach(() => {
        token = 'jwt-123';
        TestBed.configureTestingModule({
            providers: [provideHttpClient(withInterceptors([AuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionReady: Promise.resolve(), accessToken: () => token } }]
        });
        http = TestBed.inject(HttpClient);
        backend = TestBed.inject(HttpTestingController);
        loading = TestBed.inject(LoadingService);
    });

    afterEach(() => backend.verify());

    /** The session wait is a promise, so the request reaches the backend one microtask later. */
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

    it('attaches the bearer token once the session is ready', async () => {
        http.get('/x').subscribe();
        await settle();

        const req = backend.expectOne('/x');
        expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-123');
        req.flush({});
    });

    it('sends no Authorization header without a token (public pages)', async () => {
        token = null;
        http.get('/public').subscribe();
        await settle();

        const req = backend.expectOne('/public');
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush({});
    });

    it('shows the overlay while a request is in flight and hides it exactly once on success', async () => {
        http.get('/a').subscribe();
        expect(loading.isLoading()).toBeTrue();
        await settle();

        backend.expectOne('/a').flush({});

        expect(loading.isLoading()).toBeFalse();
    });

    it('hides the overlay exactly once on failure and lets the error through', async () => {
        let failed = false;
        http.get('/a').subscribe({ error: () => (failed = true) });
        http.get('/b').subscribe();
        await settle();

        backend.expectOne('/a').flush('nope', { status: 500, statusText: 'Server Error' });

        // /b is still pending, so a double decrement would wrongly clear the overlay here.
        expect(failed).toBeTrue();
        expect(loading.isLoading()).toBeTrue();

        backend.expectOne('/b').flush({});
        expect(loading.isLoading()).toBeFalse();
    });

    it('does not touch the overlay for requests marked skipLoading', async () => {
        http.get('/bg', { context: new HttpContext().set(SKIP_LOADING, true) }).subscribe();

        expect(loading.isLoading()).toBeFalse();
        await settle();
        backend.expectOne('/bg').flush({});
        expect(loading.isLoading()).toBeFalse();
    });
});
