import { Component, inject, OnDestroy } from '@angular/core';
import { Table } from '../../shared/components/table/table';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { InputTextModule } from 'primeng/inputtext';
import { TableSettings } from '../../core/models/table-setting';
import { ICustomer } from '../../core/models/customer';
import { CustomerService } from './customer.service';
import { BehaviorSubject, catchError, of, Subject, switchMap, takeUntil } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { toSignal } from '@angular/core/rxjs-interop';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-customer',
    templateUrl: './customer.html',
    standalone: true,
    imports: [Table, FormsModule, CommonModule, ButtonModule, ToolbarModule, InputTextModule, DialogModule, ReactiveFormsModule]
})
export class Customer implements OnDestroy {
    private readonly confirm = inject(ConfirmService);
    customerService = inject(CustomerService);
    destroy$ = new Subject<void>();
    refresh$ = new BehaviorSubject<void>(undefined);
    form!: FormGroup;
    customerList$ = this.refresh$.pipe(
        switchMap(() =>
            this.customerService.getAllCustomers().pipe(
                takeUntil(this.destroy$),
                catchError(() => {
                    this.notify.error('No se pudo cargar el listado de clientes.');
                    return of([]);
                })
            )
        )
    );
    customers = toSignal(this.customerList$, { initialValue: [] });
    customerDialog: boolean = false;
    tableSettings: TableSettings = {
        includesTotal: true,
        columns: [
            { field: 'name', header: 'Nombre' },
            { field: 'nit', header: 'Cédula / Nit' }
        ],
        globalFiltes: ['name', 'nit'],
        header: [
            {
                pipe: null,
                id: 'name',
                title: 'Nombre',
                size: '16rem'
            },
            {
                pipe: null,
                id: 'nit',
                title: 'Cédula / Nit',
                size: '16rem'
            }
        ],
        actions: [
            {
                id: 'edit',
                icon: 'pi pi-pencil',
                action: (row: any) => this.openNew(row)
            },
            {
                id: 'delete',
                icon: 'pi pi-trash',
                action: (rowData: any) => this.deleteCustomer(rowData.item)
            }
        ]
    };

    private readonly notify = inject(NotificationService);

    constructor(private fb: FormBuilder) {
        this.setForm();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openNew(row: any = null) {
        if (row) {
            const { name, nit, _id } = row.item;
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
            .pipe(takeUntil(this.destroy$))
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
                .pipe(takeUntil(this.destroy$))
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
