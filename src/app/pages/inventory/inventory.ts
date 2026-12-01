import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { Product } from '@core/models/product';
import { TableSettings } from '@core/models/table-setting';
import { NotificationService } from '@core/services/notification';
import { CRUD_IMPORTS } from '@shared/crud/crud-imports';
import { createCrudList } from '@shared/crud/crud-list';
import { exportInventoryToExcel } from '@shared/utils/export-inventory';
import { InventoryService } from './inventory.service';

@Component({
    selector: 'app-inventory',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [...CRUD_IMPORTS, InputNumberModule, TextareaModule],
    templateUrl: './inventory.html'
})
export class Inventory {
    private readonly notify = inject(NotificationService);

    readonly form = inject(FormBuilder).nonNullable.group({
        name: ['', Validators.required],
        quantity: [0, [Validators.required, Validators.min(1)]],
        rentalPrice: [0, [Validators.required, Validators.min(1)]],
        description: ['']
    });

    readonly crud = createCrudList<Product>({
        api: inject(InventoryService),
        form: this.form,
        labels: { one: 'el producto', saved: 'Producto guardado correctamente.', deleted: 'Producto eliminado correctamente', loadFailed: 'No se pudo cargar el inventario.' }
    });

    // No delete action: the API has no inventory delete route (see CLAUDE.md, known rough edges).
    readonly tableSettings: TableSettings<Product> = {
        recordLabel: 'productos',
        globalFilters: ['name'],
        columns: [
            { field: 'quantity', title: 'Cantidad', width: '6rem' },
            { field: 'name', title: 'Nombre', width: '16rem' },
            { field: 'rentalPrice', title: 'Precio Alquiler', width: '10rem', format: 'cop' },
            { field: 'description', title: 'Descripción', width: '16rem', sortable: false }
        ],
        actions: [{ id: 'edit', icon: 'pi pi-pencil', action: (product) => this.crud.edit(product) }]
    };

    async exportExcel() {
        try {
            await exportInventoryToExcel(this.crud.items());
        } catch {
            this.notify.error('No se pudo exportar el inventario.');
        }
    }
}
