import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api';
import { DashboardCards, DashboardChart } from '../../core/models/dashboard';

@Injectable({ providedIn: 'root' })
export class DashboardService {
    readonly PATH = 'event/dashboard';

    private apiService = inject(ApiService);

    getCards(year: number, month: number): Observable<DashboardCards> {
        return this.apiService.get<DashboardCards>(`${this.PATH}/cards`, { params: { year, month }, skipLoading: true });
    }

    getMonthlyEvents(year: number, month: number): Observable<DashboardChart> {
        return this.apiService.get<DashboardChart>(`${this.PATH}/monthly-events`, { params: { year, month }, skipLoading: true });
    }

    getMonthlyUtility(year: number, month: number): Observable<DashboardChart> {
        return this.apiService.get<DashboardChart>(`${this.PATH}/monthly-utility`, { params: { year, month }, skipLoading: true });
    }

    getMonthlyHours(year: number, month: number): Observable<DashboardChart> {
        return this.apiService.get<DashboardChart>(`${this.PATH}/monthly-hours`, { params: { year, month }, skipLoading: true });
    }
}
