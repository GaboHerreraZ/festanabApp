import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, OnInit, Signal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToolbarModule } from 'primeng/toolbar';
import { sumColumns, TableFooter, TableSettings } from '@core/models/table-setting';
import { Bill } from '../../../../core/models/bill';
import { ActivatedRoute } from '@angular/router';
import { Table } from '../../../../shared/components/table/table';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { EventsService } from '../../events.service';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

@Component({
    selector: 'app-bills',
    imports: [ButtonModule, FormsModule, Table, CheckboxModule, CommonModule, InputTextModule, TextareaModule, SelectModule, DatePickerModule, DialogModule, InputNumberModule, ToolbarModule],
    standalone: true,
    templateUrl: './bills.html'
})
export class Bills implements OnInit {
    submitted: boolean = false;
    eventId = signal<string>('');

    billDialog: boolean = false;

    bills = signal<Bill[]>([]);
    bill = {
        date: new Date(),
        value: 0,
        conciliation: false
    } as Bill;

    footerValues: Signal<TableFooter<Bill>> = computed(() => sumColumns(this.bills(), ['value']));

    paymentTypes = [
        {
            key: 'Efectivo',
            value: 'Efectivo'
        },
        {
            key: 'Transferencia',
            value: 'Transferencia'
        }
    ];

    billType = [
        {
            key: 'Administración',
            value: 'Administración'
        },
        {
            key: 'Transporte',
            value: 'Transporte'
        },
        {
            key: 'Alimentación',
            value: 'Alimentación'
        },
        {
            key: 'Imprevistos',
            value: 'Imprevistos'
        }
    ];

    paymentCompany = [
        {
            key: 'Banco de Bogotá',
            value: 'Banco de Bogotá'
        },
        {
            key: 'Bancolombia',
            value: 'Bancolombia'
        },
        {
            key: 'Nequi',
            value: 'Nequi'
        }
    ];

    tableSettings: TableSettings<Bill> = {
        globalFilters: ['name', 'observations', 'paymentType', 'paymentCompany'],
        columns: [
            {
                format: 'date',
                field: 'date',
                title: 'Fecha',
                width: '16rem'
            },
            {
                field: 'name',
                title: 'Concepto',
                width: '16rem'
            },
            {
                format: 'cop',
                field: 'value',
                title: 'Valor',
                width: '10rem'
            },
            {
                field: 'paymentType',
                title: 'Tipo de Pago',
                width: '12rem'
            },
            {
                field: 'paymentCompany',
                title: 'Medio de Pago',
                width: '12rem'
            },
            {
                field: 'observations',
                title: 'Observaciones',
                width: '20rem'
            },
            {
                field: 'conciliation',
                title: 'Conciliación',
                width: '10rem',
                type: 'boolean'
            },
            {
                field: 'billType',
                title: 'Tipo de Gasto',
                width: '10rem'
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
                action: (row) => this.deleteItem(row)
            }
        ]
    };

    activeRoute = inject(ActivatedRoute);
    eventService = inject(EventsService);

    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);

    constructor() {
        effect(() => {
            const id = this.eventId();
            if (id) this.getBills(id);
        });
    }

    ngOnInit(): void {
        this.loadDetail();
    }

    openNew(item: any) {
        this.billDialog = true;
        if (item) {
            this.bill = {
                ...item,
                date: new Date(item.date)
            } as Bill;
        }
    }

    deleteItem(item: Bill) {
        this.confirm.delete('el gasto', item.name).subscribe(() => {
            this.eventService.deleteBill(item._id).subscribe({
                next: (billDeleted) => {
                    this.bills.update((bills: Bill[]) => {
                        return bills.filter((bill) => bill._id !== billDeleted._id);
                    });

                    this.notify.success('Item eliminado correctamente');

                    this.eventService.eventId$.set('');
                    this.eventService.eventId$.set(this.eventId());
                }
            });
        });
    }

    hideDialog() {
        this.billDialog = false;
    }

    saveItem() {
        this.submitted = true;
        if (!this.bill.date || !this.bill.value || !this.bill.name || !this.bill.paymentType || (this.bill.paymentType === 'Transferencia' && !this.bill.paymentCompany) || this.bill.value === 0) {
            return;
        }

        this.bill = {
            ...this.bill,
            eventId: this.eventId()
        };

        this.eventService.addEditBill(this.bill).subscribe({
            next: (bill) => {
                this.bills.update((bills: Bill[]) => {
                    const billServer = bills.find((b) => b._id === bill._id);
                    if (billServer) {
                        return bills.map((b) => (b._id === bill._id ? bill : b));
                    }

                    bills = [...bills, bill];

                    return bills;
                });

                this.billDialog = false;

                this.notify.success('Gasto guardado correctamente.');

                this.bill = {
                    date: new Date(),
                    value: 0,
                    conciliation: false
                } as Bill;

                this.eventService.eventId$.set('');
                this.eventService.eventId$.set(this.eventId());
            }
        });
    }

    private loadDetail() {
        this.activeRoute.parent?.params.subscribe((params) => {
            this.eventId.set(params['id'] || '');
        });
    }

    private getBills(eventId: string) {
        this.eventService.getBills(eventId).subscribe({
            next: (bills) => {
                this.bills.set(bills ?? []);
            }
        });
    }
}
