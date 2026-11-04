import { Component, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EventsService } from '../../../../events.service';
import { BehaviorSubject, filter, map, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { AccordionModule } from 'primeng/accordion';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { FormsModule } from '@angular/forms';
import { TableSettings } from '../../../../../../core/models/table-setting';
import { Table } from '../../../../../../shared/components/table/table';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { Router } from '@angular/router';
import { Clipboard } from '@angular/cdk/clipboard';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { HttpErrorResponse } from '@angular/common/http';
import { IPaymentReceipt } from '../../../../../../core/models/payment-receipt';

// Espeja el allowlist del API: event/payment-receipt valida lo mismo.
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;

@Component({
    selector: 'app-event-billing',
    templateUrl: './event-billing.html',
    styleUrls: ['./event-billing.scss'],
    providers: [MessageService, ConfirmationService],
    standalone: true,
    imports: [CommonModule, AccordionModule, ToastModule, InputTextModule, InputNumberModule, FormsModule, Table, ButtonModule, TooltipModule, DialogModule, ConfirmDialogModule]
})
export class EventBilling {
    refresh$ = new BehaviorSubject<void>(undefined);

    messageService = inject(MessageService);

    confirmationService = inject(ConfirmationService);

    eventId = input<string>();
    eventService = inject(EventsService);

    router = inject(Router);

    eventId$ = toObservable(this.eventId);

    tableSettingsHours: TableSettings = {
        includesTotal: true,
        columns: [
            { field: 'date', header: 'Fecha' },
            { field: 'startTime', header: 'Hora Inicio' },
            { field: 'endTime', header: 'Hora Fin' },
            { field: 'hourPrice', header: 'Precio Hora' },

            { field: 'hrsOrd', header: 'Horas Ordinarias' },
            { field: 'valHrsOrd', header: 'Valor Horas Ordinarias' },

            { field: 'hrsExtDia', header: 'Horas Extras Diurnas' },
            { field: 'valExtDia', header: 'Valor Horas Extras Diurnas' },

            { field: 'hrsNoc', header: 'Horas Nocturnas Ordinarias' },
            { field: 'valHrsNoc', header: 'Valor Hora Nocturna Ordinaria' },

            { field: 'hrsExtNoc', header: 'Horas Extras Nocturnas Ordinarias' },
            { field: 'valExtNoc', header: 'Valor Horas Extras Nocturnas Ordinarias' },

            { field: 'hrsDomDia', header: 'Horas Diurnas Dominicales' },
            { field: 'valDomDia', header: 'Valor Horas Diurnas Dominicales' },

            { field: 'hrsExtDomDia', header: 'Horas Extra Diurnas Dominicales' },
            { field: 'valExtDomDia', header: 'Valor Horas Extra Diurnas Dominicales' },

            { field: 'hrsDomNoc', header: 'Horas Nocturnas Dominicales' },
            { field: 'valDomNoc', header: 'Valor Horas Nocturnas Dominicales' },

            { field: 'hrsExtDomNoc', header: 'Horas Extras Nocturnas Dominicales' },
            { field: 'valExtDomNoc', header: 'Valor Horas Extras Nocturnas Dominicales' },
            { field: 'auxiliaryTrasport', header: 'Auxilio Transporte' },
            { field: 'total', header: 'Total a Pagar' }
        ],
        globalFiltes: [],
        header: [
            {
                pipe: 'date',
                id: 'date',
                title: 'Fecha',
                size: '14rem'
            },
            {
                pipe: 'time',
                id: 'startTime',
                title: 'Hora Inicio',
                size: '10rem'
            },
            {
                pipe: 'time',
                id: 'endTime',
                title: 'Hora Fin',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'hourPrice',
                title: 'Precio Hora',
                size: '10rem'
            },

            {
                pipe: null,
                id: 'hrsOrd',
                title: 'Horas Ordinarias',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valHrsOrd',
                title: 'Valor Horas Ordinarias',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsExtDia',
                title: 'Horas Extras Diurnas',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valExtDia',
                title: 'Valor Horas Extras Diurnas',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsNoc',
                title: 'Horas Nocturnas Ordinarias',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valHrsNoc',
                title: 'Valor Hora Nocturna Ordinaria',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsExtNoc',
                title: 'Horas Extras Nocturnas Ordinarias',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valExtNoc',
                title: 'Valor Horas Extras Nocturnas Ordinarias',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsDomDia',
                title: 'Horas Diurnas Dominicales',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valDomDia',
                title: 'Valor Horas Diurnas Dominicales',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsExtDomDia',
                title: 'Horas Extra Diurnas Dominicales',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valExtDomDia',
                title: 'Valor Horas Extra Diurnas Dominicales',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsDomNoc',
                title: 'Horas Nocturnas Dominicales',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valDomNoc',
                title: 'Valor Horas Nocturnas Dominicales',
                size: '12rem'
            },

            {
                pipe: null,
                id: 'hrsExtDomNoc',
                title: 'Horas Extras Nocturnas Dominicales',
                size: '10rem'
            },
            {
                pipe: 'price',
                id: 'valExtDomNoc',
                title: 'Valor Horas Extras Nocturnas Dominicales',
                size: '12rem'
            },
            {
                pipe: 'price',
                id: 'auxiliaryTrasport',
                title: 'Auxilio Transporte',
                size: '12rem'
            },
            {
                pipe: 'price',
                id: 'total',
                title: 'Total a Pagar',
                size: '12rem'
            }
        ],
        actions: []
    };

    tableSettingsServices: TableSettings = {
        includesTotal: true,
        columns: [
            { field: 'date', header: 'Fecha' },
            { field: 'quantity', header: 'Cantidad' },
            { field: 'service', header: 'Servicio' },
            { field: 'servicePrice', header: 'Precio Servicio' },
            { field: 'total', header: 'Total a Pagar' },
            { field: 'observations', header: 'Observaciones' }
        ],
        globalFiltes: [],
        header: [
            {
                pipe: 'date',
                id: 'date',
                title: 'Fecha',
                size: '14rem'
            },
            {
                pipe: null,
                id: 'quantity',
                title: 'Cantidad',
                size: '14rem'
            },
            {
                pipe: null,
                id: 'service',
                title: 'Servicio',
                size: '14rem'
            },
            {
                pipe: 'price',
                id: 'servicePrice',
                title: 'Precio Servicio',
                size: '14rem'
            },
            {
                pipe: 'price',
                id: 'total',
                title: 'Total a Pagar',
                size: '12rem'
            },
            {
                pipe: null,
                id: 'observations',
                title: 'Descripción',
                size: '16rem'
            }
        ],
        actions: []
    };

    eventBilling$ = this.refresh$.pipe(
        switchMap(() =>
            this.eventId$.pipe(
                filter((id) => !!id),
                switchMap((id) =>
                    this.eventService.getEventBilling(id!).pipe(
                        map((data: any) => {
                            return data.data;
                        })
                    )
                )
            )
        )
    );

    eventBilling = toSignal(this.eventBilling$, { initialValue: [] });

    receiptDialog = false;

    selectedEmployee = signal<any>(null);

    selectedFile = signal<File | null>(null);

    selectedReceipt = signal<IPaymentReceipt | null>(null);

    constructor(private clipboard: Clipboard) {}

    openReceiptDialog(employee: any) {
        this.selectedEmployee.set(employee);
        this.selectedReceipt.set(employee?.paymentReceipt ?? null);
        this.selectedFile.set(null);
        this.receiptDialog = true;
    }

    closeReceiptDialog() {
        this.selectedFile.set(null);
    }

    onFileSelected(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];

        // Limpiar el input para que volver a elegir el mismo archivo dispare change otra vez.
        input.value = '';

        if (!file) return;

        if (!ALLOWED_MIME.includes(file.type)) {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Formato no permitido. Usa JPG, PNG, WEBP o PDF.', life: 4000 });
            return;
        }

        if (file.size > MAX_RECEIPT_BYTES) {
            this.messageService.add({ severity: 'error', summary: 'Error', detail: 'El archivo supera el límite de 3 MB.', life: 4000 });
            return;
        }

        this.selectedFile.set(file);
    }

    formatSize(bytes: number) {
        if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        return `${Math.round(bytes / 1024)} KB`;
    }

    saveReceipt() {
        const file = this.selectedFile();
        const employee = this.selectedEmployee();
        const eventId = this.eventId();

        if (!file || !employee || !eventId) return;

        this.eventService.uploadPaymentReceipt(eventId, employee.employeeId, file).subscribe((res: any) => {
            if (this.isApiError(res)) return;

            this.messageService.add({ severity: 'success', summary: 'OK', detail: 'Comprobante de pago cargado', life: 3000 });
            this.receiptDialog = false;
            this.selectedFile.set(null);
            this.refresh$.next();
        });
    }

    deleteReceipt() {
        const employee = this.selectedEmployee();
        const eventId = this.eventId();

        if (!employee || !eventId) return;

        this.confirmationService.confirm({
            message: 'Se eliminará el comprobante de pago de este empleado. El empleado dejará de verlo en su link.',
            header: 'Confirmar',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Sí',
            rejectLabel: 'No',
            accept: () => {
                this.eventService.deletePaymentReceipt(eventId, employee.employeeId).subscribe((res: any) => {
                    if (this.isApiError(res)) return;

                    this.messageService.add({ severity: 'success', summary: 'OK', detail: 'Comprobante de pago eliminado', life: 3000 });
                    this.receiptDialog = false;
                    this.selectedReceipt.set(null);
                    this.refresh$.next();
                });
            }
        });
    }

    // AuthInterceptor devuelve of(error), así que los fallos llegan por next.
    private isApiError(res: any) {
        if (res instanceof HttpErrorResponse || res?.error) {
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: res?.error?.message ?? res?.error ?? 'No se pudo completar la operación',
                life: 4000
            });
            return true;
        }

        return false;
    }

    seeBilling(employee: any) {
        const url = this.router.serializeUrl(this.router.createUrlTree([`/employee-billing`, this.eventId(), employee._id]));
        window.open(url, '_blank');
    }

    copyBillingLink(employee: any) {
        console.log('object employee', employee);
        const url = `${window.location.origin}/employee-billing/${this.eventId()}/${employee._id}`;
        this.clipboard.copy(url);
        this.messageService.add({
            severity: 'success',
            summary: 'OK',
            detail: 'Comprobante de pago copiado al portapapeles',
            life: 3000
        });
    }
}
