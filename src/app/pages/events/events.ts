import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { Table as TablePrime, TableModule } from 'primeng/table';
import { ToolbarModule } from 'primeng/toolbar';
import { Event as EventFesta } from '../../core/models/event';
import { BehaviorSubject, catchError, debounceTime, distinctUntilChanged, of, Subject, switchMap, takeUntil } from 'rxjs';
import { EventsService } from './events.service';
import { DatePickerModule } from 'primeng/datepicker';
import { TextareaModule } from 'primeng/textarea';
import { Router } from '@angular/router';
import { ICustomer } from '../../core/models/customer';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { toSignal } from '@angular/core/rxjs-interop';
import { CustomerService } from '../customer/customer.service';
import { TagModule } from 'primeng/tag';
import { Table } from '../../shared/components/table/table';
import { TableSettings } from '../../core/models/table-setting';
import { SelectModule } from 'primeng/select';
import { EVENT_STATUS_OPTIONS, eventStatusLabel, eventStatusSeverity } from '@core/models/event-status';
import { NotificationService } from '@core/services/notification';

@Component({
    selector: 'app-events',
    imports: [
        CommonModule,
        Table,
        ButtonModule,
        InputTextModule,
        TagModule,
        AutoCompleteModule,
        TableModule,
        ToolbarModule,
        IconFieldModule,
        InputIconModule,
        InputNumberModule,
        DialogModule,
        FormsModule,
        DatePickerModule,
        TextareaModule,
        ReactiveFormsModule,
        SelectModule
    ],
    standalone: true,
    templateUrl: './events.html'
})
export class Events {
    readonly eventStatus = EVENT_STATUS_OPTIONS;

    eventService = inject(EventsService);

    customerService = inject(CustomerService);

    private readonly notify = inject(NotificationService);

    destroy$ = new Subject<void>();

    selectedStatus: string | null = 'inQuote';
    searchValue: string = '';

    refresh$ = new BehaviorSubject<{ status?: string; search?: string }>({ status: 'inQuote' });

    private searchInput$ = new Subject<string>();

    private searchTerm$ = new Subject<string>();

    suggestions$ = this.searchTerm$.pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((term) => this.fetchSuggestions(term))
    );

    suggestionsSignal = toSignal(this.suggestions$, { initialValue: [] });

    events$ = this.refresh$.pipe(
        switchMap((filters) =>
            this.eventService.getAllEvents(filters).pipe(
                takeUntil(this.destroy$),
                catchError(() => {
                    this.notify.error('No se pudo cargar las cotizaciones.');
                    return of([]);
                })
            )
        )
    );

    events = toSignal(this.events$, { initialValue: [] });

    form!: FormGroup;

    eventDialog: boolean = false;

    customerSearch: ICustomer[] = [];

    router = inject(Router);

    tableSettings: TableSettings<EventFesta> = {
        globalFilters: ['owner', 'nit'],
        columns: [
            {
                field: 'status',
                title: 'Estado',
                width: '10rem',
                type: 'tag'
            },
            {
                field: 'owner',
                title: 'Nombre',
                width: '16rem'
            },
            {
                field: 'nit',
                title: 'Cédula / Nit',
                width: '10rem'
            },
            {
                field: 'description',
                title: 'Tipo de Evento',
                width: '16rem'
            },
            {
                field: 'location',
                title: 'Ubicación',
                width: '16rem'
            },
            {
                format: 'date',
                field: 'date',
                title: 'Fecha Evento',
                width: '16rem'
            },
            {
                format: 'time',
                field: 'time',
                title: 'Hora Evento',
                width: '10rem'
            }
        ],
        actions: [
            {
                id: 'edit',
                icon: 'pi pi-pencil',
                action: (row) => this.editEvent(row)
            },
            {
                id: 'detail',
                icon: 'pi pi-pen-to-square',
                action: (row) => this.goEventDetail(row)
            },
            {
                id: 'clone',
                icon: 'pi pi-clone',
                action: (row) => this.clone(row)
            }
        ],
        tag: {
            severity: (row) => eventStatusSeverity(row?.status),
            label: (row) => eventStatusLabel(row?.status)
        }
    };

    constructor(private fb: FormBuilder) {
        this.loadData();
        this.searchInput$.pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$)).subscribe((value) => {
            this.searchValue = value;
            this.emitFilters();
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    onFilterEvents(event: any) {
        this.selectedStatus = event.value ?? null;
        this.emitFilters();
    }

    onSearch(value: string) {
        this.searchInput$.next(value ?? '');
    }

    clearFilters() {
        this.selectedStatus = null;
        this.searchValue = '';
        this.emitFilters();
    }

    private emitFilters() {
        this.refresh$.next({
            status: this.selectedStatus ?? undefined,
            search: this.searchValue || undefined
        });
    }

    onSelectCustomer(customer: AutoCompleteSelectEvent) {
        const { _id, name, nit } = customer.value;
        this.form.patchValue({
            customerId: _id,
            owner: name,
            nit: nit
        });
    }

    search(event: AutoCompleteCompleteEvent) {
        this.searchTerm$.next(event.query);
    }

    openNew() {
        this.eventDialog = true;
    }

    onGlobalFilter(table: TablePrime, event: Event) {
        table.filterGlobal((event.target as HTMLInputElement).value, 'contains');
    }

    hideDialog() {
        this.eventDialog = false;
    }

    clone(event: EventFesta) {
        this.eventService
            .cloneEvent(event._id!)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (cloned) => {
                    this.goEventDetail({ ...cloned, _id: cloned.eventId });
                },
                error: () => {
                    this.notify.error('No se pudo clonar el evento.');
                }
            });
    }

    saveEvent() {
        const event = this.form.getRawValue();

        this.eventService
            .addEditEvents(event)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (data) => {
                    this.notify.success('Evento guardado correctamente.');
                    this.goEventDetail(data);
                },
                error: () => {
                    this.notify.error('No se pudo guardar el evento.');
                },
                complete: () => {
                    this.eventDialog = false;
                }
            });
    }

    editEvent(event: EventFesta) {
        this.eventDialog = true;
        this.form.patchValue({ ...event, date: new Date(event.date!), time: event.time ? new Date(event.time) : undefined });
    }

    goEventDetail(event: EventFesta) {
        this.router.navigate(['/pages/event-detail', event._id]);
    }

    private loadData() {
        this.form = this.fb.group({
            _id: [null],
            owner: ['', Validators.required],
            nit: [{ value: '', disabled: true }, Validators.required],
            description: [''],
            location: [''],
            date: [null],
            time: [null],
            customerId: [null],
            status: ['inQuote']
        });
    }

    private fetchSuggestions(term: string) {
        if (!term || term.length < 3) {
            return of([]);
        }

        return this.customerService.getCustomerByName(term);
    }
}
