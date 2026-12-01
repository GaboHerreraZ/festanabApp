import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule, Table as TablePrime } from 'primeng/table';
import { ToolbarModule } from 'primeng/toolbar';
import { BehaviorSubject, catchError, of, Subject, switchMap, takeUntil } from 'rxjs';
import { SettingService } from '../../settings.service';
import { TableSettings } from '../../../../core/models/table-setting';
import { toSignal } from '@angular/core/rxjs-interop';
import { Table } from '../../../../shared/components/table/table';
import { IService } from '../../../../core/models/service';
import { TextareaModule } from 'primeng/textarea';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-services',
    imports: [CommonModule, ButtonModule, Table, TextareaModule, InputTextModule, TableModule, ToolbarModule, IconFieldModule, InputIconModule, InputNumberModule, DialogModule, FormsModule, ReactiveFormsModule],
    standalone: true,
    templateUrl: './services.html'
})
export class Services implements OnDestroy {
    private readonly confirm = inject(ConfirmService);
    refresh$ = new BehaviorSubject<void>(undefined);
    destroy$ = new Subject<void>();

    settingService = inject(SettingService);
    private readonly notify = inject(NotificationService);
    form!: FormGroup;
    tableSettings: TableSettings<IService> = {
        globalFilters: ['service'],
        columns: [
            {
                field: 'service',
                title: 'Servicio',
                width: '16rem'
            },
            {
                format: 'cop',
                field: 'price',
                title: 'Precio',
                width: '8rem'
            },
            {
                field: 'description',
                title: 'Descripción',
                width: '16rem'
            }
        ],
        actions: [
            {
                id: 'edit',
                icon: 'pi pi-pencil',
                action: (row) => this.editService(row)
            },
            {
                id: 'delete',
                icon: 'pi pi-trash',
                action: (row) => this.deleteService(row)
            }
        ]
    };
    services$ = this.refresh$.pipe(
        switchMap(() =>
            this.settingService.getAllServices().pipe(
                takeUntil(this.destroy$),
                catchError(() => {
                    this.notify.error('No se pudo cargar el listado de servicios.');
                    return of([]);
                })
            )
        )
    );
    services = toSignal(this.services$, { initialValue: [] });
    serviceDialog: boolean = false;

    constructor(private fb: FormBuilder) {
        this.setForm();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    onGlobalFilter(table: TablePrime, event: Event) {
        table.filterGlobal((event.target as HTMLInputElement).value, 'contains');
    }

    saveService() {
        const data = this.form.getRawValue();

        this.settingService.addEditService(data).subscribe({
            next: () => {
                this.notify.success('Servicio guardado correctamente.');
                this.refresh$.next();
                this.serviceDialog = false;
                this.form.reset();
            },
            error: () => {
                this.notify.error('No se pudo guardar el servicio.');
            }
        });
    }

    newService() {
        this.serviceDialog = true;
        this.form.reset();
    }

    editService(service: IService) {
        this.serviceDialog = true;
        this.form.patchValue({ ...service });
    }

    private deleteService(service: IService) {
        this.confirm.delete('el servicio', service.service).subscribe(() => {
            this.settingService
                .deleteService(service._id!)
                .pipe(takeUntil(this.destroy$))
                .subscribe(() => {
                    this.notify.success('Servicio eliminado correctamente');
                    this.refresh$.next();
                });
        });
    }

    private setForm() {
        this.form = this.fb.group({
            _id: [''],
            service: ['', Validators.required],
            price: [0, Validators.required],
            description: ['']
        });
    }
}
