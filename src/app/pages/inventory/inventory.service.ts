import { Injectable } from '@angular/core';
import { CrudRoutes, CrudService } from '@core/services/crud.service';
import { Product } from '@core/models/product';

/** `inventory/*`. The API has no delete route for products. */
@Injectable({ providedIn: 'root' })
export class InventoryService extends CrudService<Product> {
    protected readonly routes: CrudRoutes = { list: 'inventory/get-inventory', save: 'inventory/add-edit-item', search: 'inventory/get-inventory-by-name' };

    protected readonly fields = ['name', 'quantity', 'rentalPrice', 'description'] as const;
}
