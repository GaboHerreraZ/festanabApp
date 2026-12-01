import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { IModule } from '@core/models/module';
import { TableSettings } from '@core/models/table-setting';
import { CRUD_IMPORTS } from '@shared/crud/crud-imports';
import { createCrudList } from '@shared/crud/crud-list';
import { ModuleService } from '../../module.service';

/** Catalogue of quote sections ("módulos"). */
@Component({
    selector: 'app-module',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [...CRUD_IMPORTS],
    templateUrl: './module.html'
})
export class Module {
    readonly form = inject(FormBuilder).nonNullable.group({
        module: ['', Validators.required]
    });

    readonly crud = createCrudList<IModule>({
        api: inject(ModuleService),
        form: this.form,
        labels: { one: 'el módulo', saved: 'Módulo guardado correctamente.', deleted: 'Módulo eliminado correctamente', loadFailed: 'No se pudo cargar el listado de módulos.' }
    });

    readonly tableSettings: TableSettings<IModule> = {
        globalFilters: ['module'],
        columns: [{ field: 'module', title: 'Módulo', width: '16rem' }],
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', action: (row) => this.crud.edit(row) },
            { id: 'delete', icon: 'pi pi-trash', action: (row) => this.crud.remove(row, row.module) }
        ]
    };
}
