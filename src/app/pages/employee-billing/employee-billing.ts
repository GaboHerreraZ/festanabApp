import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { IBillingHourRecord, IBillingServiceRecord } from '@core/models/event-billing';
import { IPaymentReceipt } from '@core/models/payment-receipt';
import { EventsService } from '../events/events.service';

/** Public page: one employee's settlement for one event (`/employee-billing/:eventId/:employeeId`). */
@Component({
    selector: 'app-employee-billing',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './employee-billing.html',
    imports: [CommonModule, ImageModule, PanelModule, Table, CopPipe, LongDatePipe]
})
export class EmployeeBilling {
    private readonly route = inject(ActivatedRoute);
    private readonly eventService = inject(EventsService);

    readonly tableSettingsHours = hoursTableSettings<IBillingHourRecord>();
    readonly tableSettingsServices = servicesTableSettings<IBillingServiceRecord>();

    /** Event header merged with the employee's own billing block (`event.billing[0]`). */
    readonly billingEmploye = toSignal(
        this.route.paramMap.pipe(
            map((params) => ({ eventId: params.get('eventId'), employeeId: params.get('employeeId') })),
            switchMap(({ eventId, employeeId }) =>
                !eventId || !employeeId
                    ? of(null)
                    : this.eventService.getEmployeeBilling(eventId, employeeId).pipe(
                          map((res) => {
                              const { billing, ...rest } = res[0].event;
                              return { ...rest, ...billing[0] };
                          })
                      )
            )
        ),
        { initialValue: null }
    );

    isImageReceipt(receipt: IPaymentReceipt | null | undefined): boolean {
        return typeof receipt?.mimeType === 'string' && receipt.mimeType.startsWith('image/');
    }

    // El atributo download se ignora cross-origin; Supabase respeta ?download=.
    downloadUrl(receipt: IPaymentReceipt): string {
        return `${receipt.url}?download=${encodeURIComponent(receipt.fileName)}`;
    }
}
