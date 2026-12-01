import { Injectable } from '@angular/core';
import { CrudRoutes, CrudService } from '@core/services/crud.service';
import { ICustomer } from '@core/models/customer';

/** `customer/*`. */
@Injectable({ providedIn: 'root' })
export class CustomerService extends CrudService<ICustomer> {
    protected readonly routes: CrudRoutes = { list: 'customer/get-customers', save: 'customer/add-edit-customer', remove: 'customer/delete-customer', search: 'customer/get-customer-by-name' };

    protected readonly fields = ['name', 'nit'] as const;
}
