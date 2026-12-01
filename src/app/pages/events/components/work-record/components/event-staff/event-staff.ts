import { CommonModule } from '@angular/common';
import { Component, computed, inject, input, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { ToolbarModule } from 'primeng/toolbar';
import { BehaviorSubject, filter, map, Subject, switchMap, takeUntil } from 'rxjs';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EventsService } from '../../../../events.service';
import { Table } from '../../../../../../shared/components/table/table';
import { TableSettings } from '../../../../../../core/models/table-setting';
import { IEmployee } from '../../../../../../core/models/employee';
import { IEventEmployee } from '../../../../../../core/models/event-employee';
import { apiErrorMessage } from '../../../../../../core/http/api-error';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-event-staff',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, AutoCompleteModule, Table, ToolbarModule],
    templateUrl: './event-staff.html'
})
export class EventStaff implements OnDestroy {
    private destroy$ = new Subject<void>();

    eventService = inject(EventsService);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);

    eventId = input<string>();
    employees = input<IEmployee[]>([]);

    refresh$ = new BehaviorSubject<void>(undefined);

    eventId$ = toObservable(this.eventId);

    /** Staff can be assigned once the customer approved the quote, including while settling and after completion. */
    canManageStaff = computed(() => this.eventService.eventStatus$() !== 'inQuote');

    selectedEmployee: IEmployee | null = null;
    employeeSearch: IEmployee[] = [];

    eventEmployees$ = this.refresh$.pipe(
        switchMap(() =>
            this.eventId$.pipe(
                filter((id) => !!id),
                switchMap((id) =>
                    this.eventService.getEventEmployees(id!).pipe(
                        map((rows) =>
                            (rows ?? []).map(
                                (row): IEventEmployee => ({
                                    _id: row._id,
                                    eventId: row.eventId,
                                    employeeId: row.employeeId?._id,
                                    employee: row.employeeId?.name,
                                    cc: row.employeeId?.cc,
                                    assignedAt: row.assignedAt
                                })
                            )
                        )
                    )
                )
            )
        )
    );

    eventEmployees = toSignal(this.eventEmployees$, { initialValue: [] });

    tableSettings: TableSettings = {
        includesTotal: false,
        columns: [
            { field: 'employee', header: 'Empleado' },
            { field: 'cc', header: 'Cédula' },
            { field: 'assignedAt', header: 'Asignado el' }
        ],
        globalFiltes: ['employee', 'cc'],
        header: [
            { pipe: null, id: 'employee', title: 'Empleado', size: '20rem' },
            { pipe: null, id: 'cc', title: 'Cédula', size: '14rem' },
            { pipe: 'date', id: 'assignedAt', title: 'Asignado el', size: '16rem' }
        ],
        actions: [
            {
                id: 'delete',
                icon: 'pi pi-trash',
                tooltip: 'Eliminar',
                severity: 'danger',
                action: (rowData: any) => this.removeEmployee(rowData.item)
            }
        ]
    };

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    search(event: AutoCompleteCompleteEvent) {
        const query = (event.query || '').toLowerCase();
        const assignedIds = new Set(this.eventEmployees().map((e: any) => e.employeeId));
        this.employeeSearch = this.employees().filter((item: any) => !assignedIds.has(item._id) && item.name?.toLowerCase().includes(query));
    }

    onSelect(event: AutoCompleteSelectEvent) {
        this.selectedEmployee = event.value;
    }

    assign() {
        const eventId = this.eventId();
        if (!eventId || !this.selectedEmployee?._id) return;

        this.eventService
            .addEventEmployee(eventId, this.selectedEmployee._id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.notify.success('Empleado asignado correctamente');
                    this.selectedEmployee = null;
                    this.refresh$.next();
                },
                error: (error: unknown) => {
                    this.notify.error(apiErrorMessage(error, 'No se pudo asignar el empleado'));
                }
            });
    }

    removeEmployee(item: any) {
        this.confirm.confirm(`¿Está seguro de eliminar a ${item.employee} del evento?`).subscribe(() => {
            this.eventService
                .deleteEventEmployee(item._id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.notify.success('Empleado eliminado correctamente');
                        this.refresh$.next();
                    },
                    error: () => {
                        this.notify.error('No se pudo eliminar el empleado');
                    }
                });
        });
    }
}
