import { Injectable } from '@angular/core';
import { CrudRoutes, CrudService } from '@core/services/crud.service';
import { IEmployee } from '@core/models/employee';

/** `employee/*`. */
@Injectable({ providedIn: 'root' })
export class EmployeeService extends CrudService<IEmployee> {
    protected readonly routes: CrudRoutes = { list: 'employee/get-employees', save: 'employee/add-edit-employee', remove: 'employee/delete-employee' };

    protected readonly fields = ['name', 'hourPrice', 'cc'] as const;
}
