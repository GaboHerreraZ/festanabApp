import { Component, effect, inject, input, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ToolbarModule } from 'primeng/toolbar';
import { TableSettings } from '../../../../../../core/models/table-setting';
import { ActivatedRoute } from '@angular/router';
import { EventsService } from '../../../../events.service';
import { Table } from '../../../../../../shared/components/table/table';
import { EmployeeService } from '../../../../../employee/employee.service';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { IEmployee } from '../../../../../../core/models/employee';
import { BehaviorSubject, filter, Subject, switchMap, takeUntil } from 'rxjs';
import { IService } from '../../../../../../core/models/service';
import { apiErrorMessage } from '../../../../../../core/http/api-error';
import { InputNumberModule } from 'primeng/inputnumber';
import { CommonModule } from '@angular/common';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { SettingService } from '../../../../../settings/settings.service';
import { SelectChangeEvent, SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { IEmployeeService } from '../../../../../../core/models/employee-service';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-employee-services',
    imports: [ButtonModule, AutoCompleteModule, SelectModule, FormsModule, Table, CommonModule, DatePickerModule, InputTextModule, DatePickerModule, DialogModule, ToolbarModule, InputNumberModule, TextareaModule, ReactiveFormsModule],
    templateUrl: './employee-services.html',
    standalone: true
})
export class EmployeeServices implements OnDestroy {
    refresh$ = new BehaviorSubject<void>(undefined);

    activeRoute = inject(ActivatedRoute);

    destroy$ = new Subject<void>();

    eventService = inject(EventsService);

    settingService = inject(SettingService);

    private readonly notify = inject(NotificationService);

    employeeService = inject(EmployeeService);

    private readonly confirm = inject(ConfirmService);

    detailTitle: string = '';

    eventId = input<string>();

    form!: FormGroup;

    services = toSignal(this.settingService.getAllServices(), { initialValue: [] as IService[] });

    employees = input<IEmployee[]>([]);

    timeDialog: boolean = false;

    eventId$ = toObservable(this.eventId);

    employeeServicesList$ = this.refresh$.pipe(
        switchMap(() =>
            this.eventId$.pipe(
                filter((id) => !!id),
                switchMap((id) => this.eventService.getEmployeeServiceByEventId(id!))
            )
        )
    );

    employeeServices = toSignal(this.employeeServicesList$, { initialValue: [] });

    employeeSearch: IEmployee[] = [];

    hasErrorTime: boolean = false;

    tableSettings: TableSettings<IEmployeeService> = {
        globalFilters: ['employee', 'cc'],
        columns: [
            {
                field: 'employee',
                title: 'Empleado',
                width: '16rem'
            },
            {
                field: 'cc',
                title: 'Cédula',
                width: '12rem'
            },
            {
                format: 'date',
                field: 'date',
                title: 'Fecha',
                width: '14rem'
            },
            {
                field: 'quantity',
                title: 'Cantidad',
                width: '14rem'
            },
            {
                field: 'service',
                title: 'Servicio',
                width: '14rem'
            },
            {
                format: 'cop',
                field: 'servicePrice',
                title: 'Precio Servicio',
                width: '14rem'
            },
            {
                format: 'cop',
                field: 'total',
                title: 'Total a Pagar',
                width: '12rem'
            },
            {
                field: 'observations',
                title: 'Descripción',
                width: '16rem'
            }
        ],
        actions: [
            {
                id: 'edit',
                icon: 'pi pi-pencil',
                action: (row) => this.openNew(row)
            },
            {
                id: 'delete',
                icon: 'pi pi-trash',
                action: (row) => this.deleteItem(row)
            }
        ]
    };

    constructor(private fb: FormBuilder) {
        this.setForm();

        effect(() => {
            const id = this.eventId();
            if (id) {
                this.form.patchValue({ eventId: id });
            }
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openNew(item: any) {
        this.resetForm();
        this.detailTitle = 'Nuevo Registro';

        this.timeDialog = true;
        if (item) {
            this.detailTitle = 'Editar Registro';

            const selectedService = this.services().find((s: any) => s._id === item.serviceId);
            this.form.patchValue({ ...item, date: new Date(item.date), service: selectedService || item.service });
        }
    }

    onServiceChange(event: SelectChangeEvent) {
        const { _id, price } = event.value;
        const { quantity } = this.form.getRawValue();
        this.form.patchValue({ serviceId: _id, servicePrice: price, total: price * quantity });
    }

    onSelectEmployee(employee: AutoCompleteSelectEvent) {
        const {
            value: { name, cc, hourPrice, _id }
        } = employee;

        this.form.patchValue({ cc, employee: name, hourPrice, employeeId: _id });
    }

    deleteItem(item: IEmployeeService) {
        this.confirm.delete(`el servicio ${item.service} de ${item.employee}`).subscribe(() => {
            this.eventService
                .deleteEmployeeService(item._id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.notify.success('Registro eliminado correctamente');

                        this.refresh$.next();
                    }
                });
        });
    }

    saveItem() {
        let { _id, service, ...res } = this.form.getRawValue();

        const item: IEmployeeService = {
            ...res,
            service: typeof service === 'object' ? service.service : service,
            eventId: this.eventId()
        };

        if (!_id) {
            this.eventService
                .addEmployeeService({ ...item })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.notify.success('Servicio guardado correctamente');
                        this.timeDialog = false;
                        this.resetForm();

                        this.refresh$.next();
                    },
                    error: (error: unknown) => {
                        this.notify.error(apiErrorMessage(error, 'No se pudo guardar el servicio'));
                    }
                });

            return;
        }

        this.eventService
            .editEmployeeService({ ...item, _id })
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.notify.success('Servicio actualizado correctamente');
                    this.refresh$.next();
                    this.timeDialog = false;
                    this.resetForm();
                }
            });
    }

    search(event: AutoCompleteCompleteEvent) {
        this.employeeSearch = this.employees().filter((item: any) => item.name?.includes(event.query));
    }

    private resetForm() {
        this.form.reset({ date: new Date(), eventId: this.eventId() });
    }

    private setForm() {
        this.form = this.fb.group({
            _id: [''],
            employee: ['', Validators.required],
            quantity: [1, Validators.required],
            cc: [{ value: '', disabled: true }],
            service: ['', Validators.required],
            serviceId: ['', Validators.required],
            servicePrice: [{ value: '', disabled: true }],
            date: [new Date()],
            employeeId: [''],
            observations: [''],
            eventId: [this.eventId()],
            total: [0]
        });

        this.form.controls['quantity'].valueChanges.subscribe((value) => {
            const servicePrice = this.form.controls['servicePrice'].value || 0;
            this.form.controls['total'].setValue(value * servicePrice);
        });
    }
}
