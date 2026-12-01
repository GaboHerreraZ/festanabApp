import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, catchError, debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToolbarModule } from 'primeng/toolbar';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectChangeEvent, SelectModule } from 'primeng/select';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { Event as EventFesta } from '@core/models/event';
import { ICustomer } from '@core/models/customer';
import { TableSettings } from '@core/models/table-setting';
import { EVENT_STATUS_OPTIONS, EventStatus, eventStatusLabel, eventStatusSeverity } from '@core/models/event-status';
import { NotificationService } from '@core/services/notification';
import { Table } from '@shared/components/table/table';
import { FormDialog } from '@shared/components/form-dialog/form-dialog';
import { FieldError } from '@shared/components/field-error/field-error';
import { CustomerService } from '../customer/customer.service';
import { EventsService } from './events.service';

interface EventFilters {
    status?: string;
    search?: string;
}

/** Event list with server-side status/search filters and the create/edit dialog. */
@Component({
    selector: 'app-events',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, ReactiveFormsModule, Table, FormDialog, FieldError, ButtonModule, InputTextModule, AutoCompleteModule, ToolbarModule, DatePickerModule, SelectModule],
    templateUrl: './events.html'
})
export class Events {
    private readonly destroyRef = inject(DestroyRef);
    private readonly router = inject(Router);
    private readonly notify = inject(NotificationService);
    private readonly eventService = inject(EventsService);
    private readonly customerService = inject(CustomerService);

    readonly eventStatus = EVENT_STATUS_OPTIONS;

    readonly selectedStatus = signal<EventStatus | null>('inQuote');
    private searchValue = '';
    private readonly filters$ = new BehaviorSubject<EventFilters>({ status: 'inQuote' });
    private readonly searchInput$ = new Subject<string>();

    readonly events = toSignal(
        this.filters$.pipe(
            switchMap((filters) =>
                this.eventService.getAllEvents(filters).pipe(
                    catchError(() => {
                        this.notify.error('No se pudo cargar las cotizaciones.');
                        return of([] as EventFesta[]);
                    })
                )
            )
        ),
        { initialValue: [] as EventFesta[] }
    );

    private readonly customerTerm$ = new Subject<string>();
    readonly customerSuggestions = toSignal(
        this.customerTerm$.pipe(
            debounceTime(300),
            distinctUntilChanged(),
            switchMap((term) => (term.length < 3 ? of([] as ICustomer[]) : this.customerService.search(term)))
        ),
        { initialValue: [] as ICustomer[] }
    );

    readonly eventDialog = signal(false);

    readonly form = inject(FormBuilder).group({
        _id: [null as string | null],
        owner: ['' as string | ICustomer, Validators.required],
        nit: [{ value: '', disabled: true }, Validators.required],
        description: [''],
        location: [''],
        date: [null as Date | null],
        time: [null as Date | null],
        customerId: [null as string | null],
        status: ['inQuote' as EventStatus]
    });

    readonly tableSettings: TableSettings<EventFesta> = {
        globalFilters: ['owner', 'nit'],
        columns: [
            { field: 'status', title: 'Estado', width: '10rem', type: 'tag', sortable: false },
            { field: 'owner', title: 'Nombre', width: '16rem' },
            { field: 'nit', title: 'Cédula / Nit', width: '10rem' },
            { field: 'description', title: 'Tipo de Evento', width: '16rem' },
            { field: 'location', title: 'Ubicación', width: '16rem' },
            { field: 'date', title: 'Fecha Evento', width: '16rem', format: 'date' },
            { field: 'time', title: 'Hora Evento', width: '10rem', format: 'time' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', tooltip: 'Editar', action: (row) => this.editEvent(row) },
            { id: 'detail', icon: 'pi pi-pen-to-square', tooltip: 'Abrir', action: (row) => this.goEventDetail(row) },
            { id: 'clone', icon: 'pi pi-clone', tooltip: 'Clonar', action: (row) => this.clone(row) }
        ],
        tag: {
            severity: (row) => eventStatusSeverity(row.status),
            label: (row) => eventStatusLabel(row.status)
        }
    };

    constructor() {
        this.searchInput$.pipe(debounceTime(400), distinctUntilChanged(), takeUntilDestroyed()).subscribe((value) => {
            this.searchValue = value;
            this.emitFilters();
        });
    }

    onFilterEvents(event: SelectChangeEvent) {
        this.selectedStatus.set(event.value ?? null);
        this.emitFilters();
    }

    onSearch(value: string) {
        this.searchInput$.next(value ?? '');
    }

    clearFilters() {
        this.selectedStatus.set(null);
        this.searchValue = '';
        this.emitFilters();
    }

    onSelectCustomer(event: AutoCompleteSelectEvent) {
        const customer: ICustomer = event.value;
        this.form.patchValue({ customerId: customer._id ?? null, owner: customer.name ?? '', nit: customer.nit ?? '' });
    }

    searchCustomers(event: AutoCompleteCompleteEvent) {
        this.customerTerm$.next(event.query);
    }

    openNew() {
        this.form.reset({ status: 'inQuote' });
        this.eventDialog.set(true);
    }

    editEvent(event: EventFesta) {
        this.form.reset({ status: 'inQuote' });
        this.form.patchValue({ ...event, date: event.date ? new Date(event.date) : null, time: event.time ? new Date(event.time) : null });
        this.eventDialog.set(true);
    }

    saveEvent() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const raw = this.form.getRawValue();
        const owner = raw.owner && typeof raw.owner === 'object' ? (raw.owner.name ?? '') : (raw.owner ?? '');
        const event = { ...raw, owner } as EventFesta;

        this.eventService
            .addEditEvents(event)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (saved) => {
                    this.eventDialog.set(false);
                    this.notify.success('Evento guardado correctamente.');
                    this.goEventDetail(saved);
                },
                error: () => this.notify.error('No se pudo guardar el evento.')
            });
    }

    clone(event: EventFesta) {
        this.eventService
            .cloneEvent(event._id!)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (cloned) => this.goEventDetail({ ...cloned, _id: cloned.eventId }),
                error: () => this.notify.error('No se pudo clonar el evento.')
            });
    }

    goEventDetail(event: EventFesta) {
        this.router.navigate(['/pages/event-detail', event._id]);
    }

    private emitFilters() {
        this.filters$.next({ status: this.selectedStatus() ?? undefined, search: this.searchValue || undefined });
    }
}
