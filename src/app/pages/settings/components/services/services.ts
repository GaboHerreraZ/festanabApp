import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { IService } from '@core/models/service';
import { TableSettings } from '@core/models/table-setting';
import { CRUD_IMPORTS } from '@shared/crud/crud-imports';
import { createCrudList } from '@shared/crud/crud-list';
import { ServiceCatalogService } from '../../service-catalog.service';

/** Catalogue of employee services (meals, transport...) with their unit price. */
@Component({
    selector: 'app-services',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [...CRUD_IMPORTS, InputNumberModule, TextareaModule],
    templateUrl: './services.html'
})
export class Services {
    readonly form = inject(FormBuilder).nonNullable.group({
        service: ['', Validators.required],
        price: [0, [Validators.required, Validators.min(0)]],
        description: ['']
    });

    readonly crud = createCrudList<IService>({
        api: inject(ServiceCatalogService),
        form: this.form,
        labels: { one: 'el servicio', saved: 'Servicio guardado correctamente.', deleted: 'Servicio eliminado correctamente', loadFailed: 'No se pudo cargar el listado de servicios.' }
    });

    readonly tableSettings: TableSettings<IService> = {
        globalFilters: ['service'],
        columns: [
            { field: 'service', title: 'Servicio', width: '16rem' },
            { field: 'price', title: 'Precio', width: '8rem', format: 'cop' },
            { field: 'description', title: 'Descripción', width: '16rem' }
        ],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row) => this.crud.edit(row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row) => this.crud.remove(row, row.service) }
        ]
    };
}
