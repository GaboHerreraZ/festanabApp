import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, of, switchMap } from 'rxjs';
import { ImageModule } from 'primeng/image';
import { PanelModule } from 'primeng/panel';
import { Table } from '@shared/components/table/table';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { LongDatePipe } from '@shared/pipes/long-date.pipe';
import { hoursTableSettings } from '@shared/table-settings/hours-table';
import { servicesTableSettings } from '@shared/table-settings/services-table';
import { IBillingHourRecord, IBillingServiceRecord, IEmployeeBilling } from '@core/models/event-billing';
import { IPaymentReceipt } from '@core/models/payment-receipt';
import { EventsService } from '../events/events.service';

/** Receipt plus the two derived values the template needs. */
interface ReceiptView extends IPaymentReceipt {
    isImage: boolean;
    /** The download attribute is ignored cross-origin; Supabase honours `?download=`. */
    downloadUrl: string;
}

/** Event header merged with the employee's own billing block. */
type EmployeeBillingView = Omit<IEmployeeBilling, 'paymentReceipt'> & {
    owner: string;
    date: string;
    time: string;
    location: string;
    receipt: ReceiptView | null;
};

/** Public page: one employee's settlement for one event (`/employee-billing/:eventId/:employeeId`). */
@Component({
    selector: 'app-employee-billing',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './employee-billing.html',
    imports: [DatePipe, ImageModule, PanelModule, Table, CopPipe, LongDatePipe]
})
export class EmployeeBilling {
    private readonly route = inject(ActivatedRoute);
    private readonly eventService = inject(EventsService);

    readonly tableSettingsHours = hoursTableSettings<IBillingHourRecord>();
    readonly tableSettingsServices = servicesTableSettings<IBillingServiceRecord>();

    readonly billing = toSignal(
        this.route.paramMap.pipe(
            map((params) => ({ eventId: params.get('eventId'), employeeId: params.get('employeeId') })),
            switchMap(({ eventId, employeeId }) => (!eventId || !employeeId ? of(null) : this.eventService.getEmployeeBilling(eventId, employeeId).pipe(map((res) => this.toView(res[0].event)))))
        ),
        { initialValue: null }
    );

    private toView(event: { billing: IEmployeeBilling[]; owner: string; date: string; time: string; location: string }): EmployeeBillingView {
        const { billing, ...header } = event;
        const { paymentReceipt, ...mine } = billing[0];
        const receipt: ReceiptView | null = paymentReceipt ? { ...paymentReceipt, isImage: paymentReceipt.mimeType.startsWith('image/'), downloadUrl: `${paymentReceipt.url}?download=${encodeURIComponent(paymentReceipt.fileName)}` } : null;
        return { ...header, ...mine, receipt };
    }
}
