import { inject, Injectable, signal } from '@angular/core';
import { ApiService } from '../../core/services/api';
import { Event } from '../../core/models/event';
import { EventDetail, Item, Section } from '../../core/models/event-detail.model';
import { Bill } from '../../core/models/bill';
import { IEmployeeEvent, IEmployeeHours, IHour } from '../../core/models/hour';
import { IEventTotal } from '../../core/models/event-total';
import { CustomerQuote } from '../../core/models/customer-quote';
import { from, Observable, Subject, switchMap } from 'rxjs';
import { IEmployeeService } from '../../core/models/employee-service';
import { IEventEmployeeAssignment } from '../../core/models/event-employee';
import { IEventBilling } from '../../core/models/event-billing';
import { EventStatus } from '../../core/models/event-status';

@Injectable({
    providedIn: 'root'
})
export class EventsService {
    readonly PATH = 'event';

    /** Id of the event open in `/pages/event-detail/:id`; set by `EventDetail`, read by its tabs. */
    public eventId$ = signal<string>('');

    public eventStatus$ = signal<EventStatus | ''>('');

    public isEventCompleted$ = signal<boolean>(false);

    private readonly totalsRefresh = new Subject<void>();

    private readonly settlementRefresh = new Subject<void>();

    /** Emits when a tab changed something that moves the header totals (items, bills, hours). */
    readonly totalsRefresh$ = this.totalsRefresh.asObservable();

    /** Emits after "Liquidar Evento" so the settlement tab reloads. */
    readonly settlementRefresh$ = this.settlementRefresh.asObservable();

    refreshTotals(): void {
        this.totalsRefresh.next();
    }

    refreshSettlement(): void {
        this.settlementRefresh.next();
    }

    apiService = inject(ApiService);

    getAllEvents(filters: { status?: string; search?: string } = {}) {
        const params: Record<string, string> = {};
        if (filters.status) params['status'] = filters.status;
        if (filters.search?.trim()) params['search'] = filters.search.trim();
        return this.apiService.get<Event[]>(`${this.PATH}/get-events`, { params });
    }

    getEvent(id: string) {
        return this.apiService.get<Event[]>(`${this.PATH}/get-event-by-id/${id}`);
    }

    addEditEvents(event: Event) {
        return this.apiService.post<Event>(`${this.PATH}/add-edit-event`, {
            _id: event._id || undefined,
            description: event.description,
            date: event.date,
            owner: event.owner,
            nit: event.nit,
            location: event.location,
            time: event.time,
            customerId: event.customerId,
            status: event.status
        });
    }

    getEventById(eventId: string) {
        return this.apiService.get<EventDetail>(`${this.PATH}/event-detail/${eventId}`);
    }

    updateEventStatusById(eventId: string, status: EventStatus) {
        return this.apiService.post(`${this.PATH}/event-detail/update-status`, { _id: eventId, status });
    }

    saveSection(eventId: string, section: string) {
        return this.apiService.post<Section>(`${this.PATH}/event-detail/${eventId}/section`, { name: section });
    }

    saveItemSection(eventId: string, sectionId: string, item: Item) {
        return this.apiService.post<Item>(`${this.PATH}/event-detail/${eventId}/section/${sectionId}/item`, { ...item });
    }

    deleteItem(eventId: string, sectionId: string, itemId: string) {
        return this.apiService.delete<string>(`${this.PATH}/event-detail/${eventId}/section/${sectionId}/item/${itemId}`);
    }

    getBills(eventId: string) {
        return this.apiService.get<Bill[]>(`${this.PATH}/get-bills/${eventId}`);
    }

    addEditBill(bill: Bill) {
        return this.apiService.post<Bill>(`${this.PATH}/add-edit-bill`, bill);
    }

    deleteBill(billId: string) {
        return this.apiService.delete<Bill>(`${this.PATH}/delete-bill/${billId}`);
    }

    getHoursByEventId(eventId: string) {
        return this.apiService.get<IEmployeeHours[]>(`${this.PATH}/get-hours-by-event-id/${eventId}`);
    }

    addNewHour(hour: IHour) {
        return this.apiService.post(`${this.PATH}/add-hour`, hour);
    }

    editHour(hour: IHour) {
        return this.apiService.post(`${this.PATH}/edit-hour`, hour);
    }

    getTotalsByEventId(eventId: string) {
        return this.apiService.get<IEventTotal>(`${this.PATH}/get-totals-by-event/${eventId}`);
    }

    deleteHour(hourId: string) {
        return this.apiService.delete(`${this.PATH}/delete-hour/${hourId}`);
    }

    setHourApproval(hourId: string, approved: boolean, observations?: string) {
        const payload: { approved: boolean; observations?: string } = { approved };
        if (!approved && observations) payload.observations = observations;
        return this.apiService.patch(`${this.PATH}/set-hour-approval/${hourId}`, payload);
    }

    getEmployeeEventsByCc(cc: string) {
        return this.apiService.get<IEmployeeEvent[]>(`${this.PATH}/get-employee-events-by-cc/${cc}`);
    }

    getEventEmployees(eventId: string) {
        return this.apiService.get<IEventEmployeeAssignment[]>(`${this.PATH}/get-event-employees/${eventId}`);
    }

    addEventEmployee(eventId: string, employeeId: string) {
        return this.apiService.post(`${this.PATH}/add-event-employee`, { eventId, employeeId });
    }

    deleteEventEmployee(id: string) {
        return this.apiService.delete(`${this.PATH}/delete-event-employee/${id}`);
    }

    debugClassifyHours(payload: { startTime: string; endTime: string; hourPrice: number }) {
        return this.apiService.post(`${this.PATH}/debug-classify-hours`, payload);
    }

    editSectionDescription(eventId: string, sectionId: string, description: string) {
        return this.apiService.post<boolean>(`${this.PATH}/edit-section`, { eventId, sectionId, description });
    }

    updateAiuSection(eventId: string, sectionId: string, items: Item[]) {
        return this.apiService.post<boolean>(`${this.PATH}/update-aiu-section`, { eventId, sectionId, items });
    }

    deleteSection(eventId: string, sectionId: string) {
        return this.apiService.delete(`${this.PATH}/delete-section/${eventId}/${sectionId}`);
    }

    cloneEvent(eventId: string) {
        return this.apiService.post<Event & { eventId: string }>(`${this.PATH}/clone-event/${eventId}`, {});
    }

    deleteEventById(eventId: string) {
        return this.apiService.delete(`${this.PATH}/delete-event/${eventId}`);
    }

    newCustomerQuote(eventId: string): Observable<CustomerQuote> {
        return this.apiService.post<CustomerQuote>(`${this.PATH}/customer-quote/`, { eventId });
    }

    getAllCustomerQuotes(eventId: string): Observable<CustomerQuote[]> {
        return this.apiService.get<CustomerQuote[]>(`${this.PATH}/customer-quotes/${eventId}`);
    }

    deleteCustomerQuote(quoteId: string) {
        return this.apiService.delete<CustomerQuote>(`${this.PATH}/delete-customer-quote/${quoteId}`);
    }

    getCustomerQuote(quoteId: string) {
        return this.apiService.get<CustomerQuote>(`${this.PATH}/get-customer-quote/${quoteId}`);
    }

    // employee-services

    getEmployeeServiceByEventId(eventId: string) {
        return this.apiService.get<IEmployeeService[]>(`${this.PATH}/get-employee-services-by-event-id/${eventId}`);
    }

    addEmployeeService(employeeService: IEmployeeService) {
        return this.apiService.post(`${this.PATH}/add-employee-service`, employeeService);
    }

    editEmployeeService(employeeService: IEmployeeService) {
        return this.apiService.post(`${this.PATH}/edit-employee-service`, employeeService);
    }

    deleteEmployeeService(employeId: string) {
        return this.apiService.delete(`${this.PATH}/delete-employee-service/${employeId}`);
    }

    setEventBilling(eventId: string) {
        return this.apiService.post(`${this.PATH}/event-billing/${eventId}`, {});
    }

    getEventBilling(eventId: string) {
        return this.apiService.get<IEventBilling>(`${this.PATH}/get-event-billing/${eventId}`);
    }

    getEmployeeBilling(eventId: string, employeeId: string) {
        return this.apiService.get<any[]>(`${this.PATH}/get-employee-billing/${eventId}/${employeeId}`);
    }

    uploadPaymentReceipt(eventId: string, employeeId: string, file: File) {
        return from(this.fileToBase64(file)).pipe(switchMap((data) => this.apiService.post(`${this.PATH}/payment-receipt/${eventId}/${employeeId}`, { fileName: file.name, mimeType: file.type, data })));
    }

    deletePaymentReceipt(eventId: string, employeeId: string) {
        return this.apiService.delete<void>(`${this.PATH}/payment-receipt/${eventId}/${employeeId}`);
    }

    private fileToBase64(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '');
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }
}
