import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ICustomer } from '@core/models/customer';
import { TableSettings } from '@core/models/table-setting';
import { CRUD_IMPORTS } from '@shared/crud/crud-imports';
import { createCrudList } from '@shared/crud/crud-list';
import { CustomerService } from './customer.service';

@Component({
    selector: 'app-customer',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [...CRUD_IMPORTS],
    templateUrl: './customer.html'
})
export class Customer {
    readonly form = inject(FormBuilder).nonNullable.group({
        name: ['', Validators.required],
        nit: ['', Validators.required]
    });

    readonly crud = createCrudList<ICustomer>({
        api: inject(CustomerService),
        form: this.form,
        labels: { one: 'el cliente', saved: 'Cliente guardado correctamente.', deleted: 'Cliente eliminado correctamente', loadFailed: 'No se pudo cargar el listado de clientes.' }
    });

    readonly tableSettings: TableSettings<ICustomer> = {
        globalFilters: ['name', 'nit'],
        columns: [
            { field: 'name', title: 'Nombre', width: '16rem' },
            { field: 'nit', title: 'Cédula / Nit', width: '16rem' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row) => this.crud.edit(row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row) => this.crud.remove(row, row.name) }
        ]
    };
}
