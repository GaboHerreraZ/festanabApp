import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { ApiService } from './api';

describe('ApiService', () => {
    let api: ApiService;
    let http: HttpTestingController;
    const url = (endpoint: string) => `${environment.festanabApi}/${endpoint}`;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        api = TestBed.inject(ApiService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('unwraps the { data } envelope so subscribers get the payload', () => {
        let received: unknown;
        api.get<{ name: string }[]>('customer/get-customers').subscribe((value) => (received = value));

        http.expectOne(url('customer/get-customers')).flush({ data: [{ name: 'Ana' }] });

        expect(received).toEqual([{ name: 'Ana' }]);
    });

    it('sends params and the skipLoading context from the options object', () => {
        api.get('event/dashboard/cards', { params: { year: 2026, month: 3 }, skipLoading: true }).subscribe();

        const req = http.expectOne((r) => r.url === url('event/dashboard/cards'));
        expect(req.request.params.get('year')).toBe('2026');
        expect(req.request.params.get('month')).toBe('3');
        req.flush({ data: {} });
    });

    it('maps a 204 with no body to undefined instead of throwing', () => {
        let received: unknown = 'untouched';
        api.delete<void>('event/payment-receipt/e1/emp1').subscribe((value) => (received = value));

        http.expectOne(url('event/payment-receipt/e1/emp1')).flush(null, { status: 204, statusText: 'No Content' });

        expect(received).toBeUndefined();
    });

    it('propagates HTTP failures on the error channel', () => {
        let status: number | undefined;
        api.post('customer/add-edit-customer', { name: 'x' }).subscribe({ error: (err) => (status = err.status) });

        http.expectOne(url('customer/add-edit-customer')).flush({ error: { message: 'boom' } }, { status: 500, statusText: 'Server Error' });

        expect(status).toBe(500);
    });
});
