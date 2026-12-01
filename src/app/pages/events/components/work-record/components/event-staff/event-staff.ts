import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { ToolbarModule } from 'primeng/toolbar';
import { Table } from '@shared/components/table/table';
import { TableSettings } from '@core/models/table-setting';
import { IEmployee } from '@core/models/employee';
import { IEventEmployee } from '@core/models/event-employee';
import { apiErrorMessage } from '@core/http/api-error';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { refreshable } from '@shared/utils/refreshable';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { EventsService } from '../../../../events.service';

/** Staff tab: which employees are assigned to the event. */
@Component({
    selector: 'app-event-staff',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, ButtonModule, AutoCompleteModule, Table, ToolbarModule, EmptyState],
    templateUrl: './event-staff.html'
})
export class EventStaff {
    private readonly destroyRef = inject(DestroyRef);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    readonly eventService = inject(EventsService);

    readonly eventId = input.required<string>();
    readonly employees = input<IEmployee[]>([]);

    /** Staff can be assigned once the customer approved the quote, including while settling and after completion. */
    readonly canManageStaff = computed(() => this.eventService.eventStatus$() !== 'inQuote');

    private readonly refresh$ = new Subject<void>();
    readonly eventEmployees = refreshable(
        this.eventId,
        this.refresh$,
        (id) =>
            this.eventService.getEventEmployees(id).pipe(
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
            ),
        [] as IEventEmployee[]
    );

    readonly selectedEmployee = signal<IEmployee | null>(null);
    employeeSearch: IEmployee[] = [];

    readonly tableSettings: TableSettings<IEventEmployee> = {
        globalFilters: ['employee', 'cc'],
        columns: [
            { field: 'employee', title: 'Empleado', width: '20rem' },
            { field: 'cc', title: 'Cédula', width: '14rem' },
            { field: 'assignedAt', title: 'Asignado el', width: '16rem', format: 'date' }
        ],
        actions: [{ id: 'delete', icon: 'pi pi-trash', tooltip: 'Eliminar', severity: 'danger', action: (row) => this.removeEmployee(row) }]
    };

    search(event: AutoCompleteCompleteEvent) {
        const query = (event.query || '').toLowerCase();
        const assignedIds = new Set(this.eventEmployees().map((e) => e.employeeId));
        this.employeeSearch = this.employees().filter((item) => !assignedIds.has(item._id) && !!item.name?.toLowerCase().includes(query));
    }

    assign() {
        const employeeId = this.selectedEmployee()?._id;
        if (!employeeId) return;

        this.eventService
            .addEventEmployee(this.eventId(), employeeId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.notify.success('Empleado asignado correctamente');
                    this.selectedEmployee.set(null);
                    this.refresh$.next();
                },
                error: (error: unknown) => this.notify.error(apiErrorMessage(error, 'No se pudo asignar el empleado'))
            });
    }

    removeEmployee(item: IEventEmployee) {
        this.confirm
            .confirm(`¿Está seguro de eliminar a ${item.employee} del evento?`)
            .pipe(
                switchMap(() => this.eventService.deleteEventEmployee(item._id)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: () => {
                    this.notify.success('Empleado eliminado correctamente');
                    this.refresh$.next();
                },
                error: (error: unknown) => this.notify.error(apiErrorMessage(error, 'No se pudo eliminar el empleado'))
            });
    }
}
