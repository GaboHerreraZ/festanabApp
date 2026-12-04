import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { ToolbarModule } from 'primeng/toolbar';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectChangeEvent, SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { Table } from '@shared/components/table/table';
import { TableSettings } from '@core/models/table-setting';
import { IEmployee } from '@core/models/employee';
import { IService } from '@core/models/service';
import { IEmployeeService } from '@core/models/employee-service';
import { apiErrorMessage } from '@core/http/api-error';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { refreshable } from '@shared/utils/refreshable';
import { FormDialog } from '@shared/components/form-dialog/form-dialog';
import { FieldError } from '@shared/components/field-error/field-error';
import { ServiceCatalogService } from '../../../../../settings/service-catalog.service';
import { EventsService } from '../../../../events.service';

/** Services tab: extra services (meals, transport...) billed per employee. */
@Component({
    selector: 'app-employee-services',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, ReactiveFormsModule, ButtonModule, AutoCompleteModule, SelectModule, Table, DatePickerModule, InputTextModule, ToolbarModule, InputNumberModule, TextareaModule, FormDialog, FieldError],
    templateUrl: './employee-services.html'
})
export class EmployeeServices {
    private readonly destroyRef = inject(DestroyRef);
    private readonly fb = inject(FormBuilder);
    private readonly serviceCatalog = inject(ServiceCatalogService);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    readonly eventService = inject(EventsService);

    readonly eventId = input.required<string>();
    readonly employees = input<IEmployee[]>([]);

    readonly isCompleted = this.eventService.isEventCompleted$;

    readonly services = toSignal(this.serviceCatalog.list(), { initialValue: [] as IService[] });

    private readonly refresh$ = new Subject<void>();
    readonly employeeServices = refreshable(this.eventId, this.refresh$, (id) => this.eventService.getEmployeeServiceByEventId(id), [] as IEmployeeService[]);

    readonly timeDialog = signal(false);
    readonly detailTitle = signal('');
    employeeSearch: IEmployee[] = [];

    readonly form = this.fb.group({
        _id: [''],
        employee: [null as IEmployee | string | null, Validators.required],
        employeeId: [''],
        cc: [{ value: '', disabled: true }],
        service: [null as IService | string | null, Validators.required],
        serviceId: ['', Validators.required],
        servicePrice: [0, [Validators.required, Validators.min(0)]],
        quantity: [1, [Validators.required, Validators.min(1)]],
        total: [{ value: 0, disabled: true }],
        date: [new Date()],
        observations: ['']
    });

    readonly tableSettings: TableSettings<IEmployeeService> = {
        globalFilters: ['employee', 'cc'],
        columns: [
            { field: 'employee', title: 'Empleado', width: '16rem' },
            { field: 'cc', title: 'Cédula', width: '12rem' },
            { field: 'date', title: 'Fecha', width: '14rem', format: 'date' },
            { field: 'quantity', title: 'Cantidad', width: '14rem' },
            { field: 'service', title: 'Servicio', width: '14rem' },
            { field: 'servicePrice', title: 'Precio Servicio', width: '14rem', format: 'cop' },
            { field: 'total', title: 'Total a Pagar', width: '12rem', format: 'cop' },
            { field: 'observations', title: 'Descripción', width: '16rem' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row) => this.openDialog(row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row) => this.deleteItem(row) }
        ]
    };

    constructor() {
        // total is always price × quantity; both inputs funnel through recalcTotal.
        this.form.controls.quantity.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.recalcTotal());
        this.form.controls.servicePrice.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.recalcTotal());
    }

    openDialog(item: IEmployeeService | null) {
        this.form.reset({ date: new Date(), quantity: 1 });
        this.detailTitle.set(item ? 'Editar Registro' : 'Nuevo Registro');

        if (item) {
            const selectedService = this.services().find((s) => s._id === item.serviceId);
            this.form.patchValue({ ...item, date: new Date(item.date), service: selectedService ?? item.service });
        }

        this.timeDialog.set(true);
    }

    closeDialog() {
        this.timeDialog.set(false);
    }

    onServiceChange(event: SelectChangeEvent) {
        const service: IService | null = event.value;
        this.form.patchValue({ serviceId: service?._id ?? '', servicePrice: service?.price ?? 0 });
        this.recalcTotal();
    }

    onSelectEmployee(event: AutoCompleteSelectEvent) {
        const employee: IEmployee = event.value;
        this.form.patchValue({ cc: String(employee.cc ?? ''), employeeId: employee._id ?? '' });
    }

    search(event: AutoCompleteCompleteEvent) {
        const query = event.query.toLowerCase();
        this.employeeSearch = this.employees().filter((e) => e.name?.toLowerCase().includes(query));
    }

    saveItem() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const raw = this.form.getRawValue();
        const item = {
            ...raw,
            _id: raw._id || undefined,
            employee: typeof raw.employee === 'object' ? (raw.employee?.name ?? '') : raw.employee,
            service: typeof raw.service === 'object' ? (raw.service?.service ?? '') : raw.service,
            observations: raw.observations || null,
            eventId: this.eventId()
        } as unknown as IEmployeeService;

        const request$ = item._id ? this.eventService.editEmployeeService(item) : this.eventService.addEmployeeService(item);
        request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.notify.success(item._id ? 'Servicio actualizado correctamente' : 'Servicio guardado correctamente');
                this.timeDialog.set(false);
                this.refresh$.next();
                this.eventService.refreshTotals();
            },
            error: (error: unknown) => this.notify.error(apiErrorMessage(error, 'No se pudo guardar el servicio'))
        });
    }

    deleteItem(item: IEmployeeService) {
        this.confirm
            .delete(`el servicio ${item.service} de ${item.employee}`)
            .pipe(
                switchMap(() => this.eventService.deleteEmployeeService(item._id)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(() => {
                this.notify.success('Registro eliminado correctamente');
                this.refresh$.next();
                this.eventService.refreshTotals();
            });
    }

    private recalcTotal() {
        const { quantity, servicePrice } = this.form.getRawValue();
        this.form.controls.total.setValue((quantity ?? 0) * (servicePrice ?? 0), { emitEvent: false });
    }
}
