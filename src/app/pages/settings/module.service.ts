import { Injectable } from '@angular/core';
import { CrudRoutes, CrudService } from '@core/services/crud.service';
import { IModule } from '@core/models/module';

/** Quote section catalogue (`util/module/*`). */
@Injectable({ providedIn: 'root' })
export class ModuleService extends CrudService<IModule> {
    protected readonly routes: CrudRoutes = { list: 'util/module/all', save: 'util/module/add-edit-module', remove: 'util/module/delete-module' };

    protected readonly fields = ['module'] as const;
}
