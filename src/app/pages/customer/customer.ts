import { Component, DestroyRef, inject } from '@angular/core';
import { Table } from '../../shared/components/table/table';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { InputTextModule } from 'primeng/inputtext';
import { TableSettings } from '../../core/models/table-setting';
import { ICustomer } from '../../core/models/customer';
import { CustomerService } from './customer.service';
import { BehaviorSubject, catchError, of, switchMap } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-customer',
    templateUrl: './customer.html',
    standalone: true,
    imports: [Table, FormsModule, CommonModule, ButtonModule, ToolbarModule, InputTextModule, DialogModule, ReactiveFormsModule]
})
export class Customer {
    private readonly destroyRef = inject(DestroyRef);

    private readonly confirm = inject(ConfirmService);
    customerService = inject(CustomerService);
    refresh$ = new BehaviorSubject<void>(undefined);
    form!: FormGroup;
    customerList$ = this.refresh$.pipe(
        switchMap(() =>
            this.customerService.getAllCustomers().pipe(
                catchError(() => {
                    this.notify.error('No se pudo cargar el listado de clientes.');
                    return of([]);
                })
            )
        )
    );
    customers = toSignal(this.customerList$, { initialValue: [] });
    customerDialog: boolean = false;
    tableSettings: TableSettings<ICustomer> = {
        globalFilters: ['name', 'nit'],
        columns: [
            {
                field: 'name',
                title: 'Nombre',
                width: '16rem'
            },
            {
                field: 'nit',
                title: 'Cédula / Nit',
                width: '16rem'
            }
        ],
        actions: [
            {
                id: 'edit',
                icon: 'pi pi-pencil',
                action: (row) => this.openNew(row)
            },
            {
                id: 'delete',
                icon: 'pi pi-trash',
                action: (row) => this.deleteCustomer(row)
            }
        ]
    };

    private readonly notify = inject(NotificationService);

    constructor(private fb: FormBuilder) {
        this.setForm();
    }

    openNew(customer: ICustomer | null = null) {
        if (customer) {
            const { name, nit, _id } = customer;
            this.form.setValue({ _id, name, nit });
        } else {
            this.form.reset({ _id: '', name: '', nit: '' });
        }
        this.customerDialog = true;
    }

    hideDialog() {
        this.customerDialog = false;
    }

    saveCustomer() {
        const { name, nit, _id } = this.form.value;
        const customer: ICustomer = {
            name,
            nit,
            _id
        };

        this.customerService
            .addEditCustomer(customer)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.notify.success('Cliente guardado correctamente.');
                    this.refresh$.next();
                },
                error: () => {
                    this.notify.error('No se pudo guardar el cliente.');
                },
                complete: () => {
                    this.customerDialog = false;
                }
            });
    }

    private deleteCustomer(customer: ICustomer) {
        this.confirm.delete('el cliente', customer.name).subscribe(() => {
            this.customerService
                .deleteCustomer(customer._id!)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe(() => {
                    this.notify.success('Cliente eliminado correctamente');
                    this.refresh$.next();
                });
        });
    }

    private setForm() {
        this.form = this.fb.group({
            _id: [''],
            name: ['', Validators.required],
            nit: ['', Validators.required]
        });
    }
}
