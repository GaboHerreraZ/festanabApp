import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Table } from '@shared/components/table/table';
import { TableSettings } from '@core/models/table-setting';
import { IEmployeeHours, IHour } from '@core/models/hour';
import { hourColumns, sumHourAmounts } from '@shared/table-settings/hours-table';

/** One employee's hour records inside the labour accordion, with approve / reject / edit / delete. */
@Component({
    selector: 'app-employee-hours',
    standalone: true,
    imports: [Table],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './employee-hours.html'
})
export class EmployeeHours {
    readonly employeeData = input.required<IEmployeeHours>();
    readonly hideActions = input<boolean>(false);

    readonly edit = output<IHour>();
    readonly delete = output<IHour>();
    readonly approve = output<IHour>();
    readonly reject = output<IHour>();

    readonly hours = computed(() => this.employeeData().horas ?? []);

    readonly footer = computed(() => sumHourAmounts(this.hours()));

    readonly tableSettings: TableSettings<IHour> = {
        columns: [{ field: 'approved', title: 'Estado', width: '10rem', type: 'tag', sortable: false }, { field: 'observations', title: 'Observaciones', width: '16rem' }, ...hourColumns<IHour>()],
        actions: [
            { id: 'approve', icon: 'pi pi-check', tooltip: 'Aprobar', severity: 'success', hide: (item) => item.approved === true, action: (item) => this.approve.emit(item) },
            { id: 'reject', icon: 'pi pi-times', tooltip: 'Rechazar', severity: 'danger', hide: (item) => item.approved === false && !!item.approvedAt, action: (item) => this.reject.emit(item) },
            { id: 'edit', icon: 'pi pi-pencil', tooltip: 'Editar', action: (item) => this.edit.emit(item) },
            { id: 'delete', icon: 'pi pi-trash', tooltip: 'Eliminar', severity: 'danger', action: (item) => this.delete.emit(item) }
        ],
        tag: {
            severity: (item) => (item.approved ? 'success' : item.approvedAt ? 'danger' : 'warn'),
            label: (item) => (item.approved ? 'Aprobada' : item.approvedAt ? 'Rechazada' : 'Pendiente')
        }
    };
}
