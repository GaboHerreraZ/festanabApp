import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { IEmployee } from '@core/models/employee';
import { TableSettings } from '@core/models/table-setting';
import { CRUD_IMPORTS } from '@shared/crud/crud-imports';
import { createCrudList } from '@shared/crud/crud-list';
import { EmployeeService } from './employee.service';

@Component({
    selector: 'app-employee',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [...CRUD_IMPORTS, InputNumberModule],
    templateUrl: './employee.html'
})
export class Employee {
    readonly form = inject(FormBuilder).nonNullable.group({
        name: ['', Validators.required],
        cc: ['', Validators.required],
        hourPrice: [0, [Validators.required, Validators.min(1)]]
    });

    readonly crud = createCrudList<IEmployee>({
        api: inject(EmployeeService),
        form: this.form,
        labels: { one: 'el empleado', saved: 'Empleado guardado correctamente.', deleted: 'Empleado eliminado correctamente', loadFailed: 'No se pudo cargar el listado de empleados.' }
    });

    readonly tableSettings: TableSettings<IEmployee> = {
        globalFilters: ['name', 'cc'],
        columns: [
            { field: 'name', title: 'Nombre', width: '16rem' },
            { field: 'cc', title: 'Cédula', width: '16rem' },
            { field: 'hourPrice', title: 'Precio Hora', width: '16rem', format: 'cop' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row) => this.crud.edit(row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row) => this.crud.remove(row, row.name) }
        ]
    };
}
