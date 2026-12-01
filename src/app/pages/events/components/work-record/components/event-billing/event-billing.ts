import { Component, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EventsService } from '../../../../events.service';
import { BehaviorSubject, filter, switchMap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { AccordionModule } from 'primeng/accordion';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { FormsModule } from '@angular/forms';
import { hoursTableSettings } from '@shared/table-settings/hours-table';
import { servicesTableSettings } from '@shared/table-settings/services-table';
import { Table } from '../../../../../../shared/components/table/table';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { PublicLinkService } from '@core/services/public-link';
import { Clipboard } from '@angular/cdk/clipboard';
import { DialogModule } from 'primeng/dialog';
import { apiErrorMessage } from '../../../../../../core/http/api-error';
import { IPaymentReceipt } from '../../../../../../core/models/payment-receipt';
import { IBillingHourRecord, IBillingServiceRecord, IEmployeeBilling } from '../../../../../../core/models/event-billing';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';

// Espeja el allowlist del API: event/payment-receipt valida lo mismo.
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;

@Component({
    selector: 'app-event-billing',
    templateUrl: './event-billing.html',
    styleUrls: ['./event-billing.scss'],
    standalone: true,
    imports: [CommonModule, AccordionModule, InputTextModule, InputNumberModule, FormsModule, Table, ButtonModule, TooltipModule, DialogModule]
})
export class EventBilling {
    refresh$ = new BehaviorSubject<void>(undefined);

    private readonly notify = inject(NotificationService);

    private readonly confirm = inject(ConfirmService);

    eventId = input<string>();
    eventService = inject(EventsService);

    private readonly publicLink = inject(PublicLinkService);

    eventId$ = toObservable(this.eventId);

    readonly tableSettingsHours = hoursTableSettings<IBillingHourRecord>();

    readonly tableSettingsServices = servicesTableSettings<IBillingServiceRecord>();

    eventBilling$ = this.refresh$.pipe(
        switchMap(() =>
            this.eventId$.pipe(
                filter((id) => !!id),
                switchMap((id) => this.eventService.getEventBilling(id!))
            )
        )
    );

    eventBilling = toSignal(this.eventBilling$, { initialValue: null });

    receiptDialog = false;

    selectedEmployee = signal<IEmployeeBilling | null>(null);

    selectedFile = signal<File | null>(null);

    selectedReceipt = signal<IPaymentReceipt | null>(null);

    constructor(private clipboard: Clipboard) {}

    openReceiptDialog(employee: IEmployeeBilling) {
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
            this.notify.error('Formato no permitido. Usa JPG, PNG, WEBP o PDF.');
            return;
        }

        if (file.size > MAX_RECEIPT_BYTES) {
            this.notify.error('El archivo supera el límite de 3 MB.');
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

        this.eventService.uploadPaymentReceipt(eventId, employee.employeeId, file).subscribe({
            next: () => {
                this.notify.success('Comprobante de pago cargado');
                this.receiptDialog = false;
                this.selectedFile.set(null);
                this.refresh$.next();
            },
            error: (err: unknown) => this.notifyError(err)
        });
    }

    deleteReceipt() {
        const employee = this.selectedEmployee();
        const eventId = this.eventId();

        if (!employee || !eventId) return;

        this.confirm.confirm('Se eliminará el comprobante de pago de este empleado. El empleado dejará de verlo en su link.').subscribe(() => {
            this.eventService.deletePaymentReceipt(eventId, employee.employeeId).subscribe({
                next: () => {
                    this.notify.success('Comprobante de pago eliminado');
                    this.receiptDialog = false;
                    this.selectedReceipt.set(null);
                    this.refresh$.next();
                },
                error: (err: unknown) => this.notifyError(err)
            });
        });
    }

    private notifyError(err: unknown) {
        this.notify.error(apiErrorMessage(err, 'No se pudo completar la operación'));
    }

    seeBilling(employee: any) {
        this.publicLink.openInNewTab(this.publicLink.employeeBilling(this.eventId()!, employee._id));
    }

    copyBillingLink(employee: any) {
        this.clipboard.copy(this.publicLink.employeeBilling(this.eventId()!, employee._id));
        this.notify.success('Link del comprobante copiado al portapapeles');
    }
}
