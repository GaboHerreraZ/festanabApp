import { Injectable } from '@angular/core';
import { CrudRoutes, CrudService } from '@core/services/crud.service';
import { IService } from '@core/models/service';

/** Employee service catalogue, e.g. meals or transport (`util/services/*`). */
@Injectable({ providedIn: 'root' })
export class ServiceCatalogService extends CrudService<IService> {
    protected readonly routes: CrudRoutes = { list: 'util/services/all', save: 'util/services/add-edit-service', remove: 'util/services/delete-service' };

    protected readonly fields = ['service', 'price', 'description'] as const;
}
