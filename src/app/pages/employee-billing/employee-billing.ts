import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { map, of, Subject, switchMap, takeUntil } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { EventsService } from '../events/events.service';
import { CommonModule } from '@angular/common';
import { ImageModule } from 'primeng/image';
import { PanelModule } from 'primeng/panel';
import { hoursTableSettings } from '@shared/table-settings/hours-table';
import { servicesTableSettings } from '@shared/table-settings/services-table';
import { IBillingHourRecord, IBillingServiceRecord } from '@core/models/event-billing';
import { Table } from '../../shared/components/table/table';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { LongDatePipe } from '@shared/pipes/long-date.pipe';

@Component({
    selector: 'app-employee-billing',
    templateUrl: './employee-billing.html',
    imports: [CommonModule, ImageModule, PanelModule, Table, CopPipe, LongDatePipe]
})
export class EmployeeBilling {
    activatedRoute = inject(ActivatedRoute);

    eventService = inject(EventsService);

    destroy$ = new Subject<void>();

    readonly tableSettingsHours = hoursTableSettings<IBillingHourRecord>();

    readonly tableSettingsServices = servicesTableSettings<IBillingServiceRecord>();

    billingEmploye = toSignal(
        this.activatedRoute.params.pipe(
            takeUntil(this.destroy$),
            map((params) => {
                return {
                    employeeId: params['employeeId']!,
                    eventId: params['eventId']!
                };
            }),
            switchMap(({ eventId, employeeId }) =>
                !eventId || !employeeId
                    ? of(null)
                    : this.eventService.getEmployeeBilling(eventId, employeeId).pipe(
                          map((res) => {
                              const data = res[0];
                              const { event } = data;
                              const { billing, ...rest } = event;

                              const employeBilling = {
                                  ...rest,
                                  ...billing[0]
                              };

                              return employeBilling;
                          })
                      )
            )
        ),
        { initialValue: { employeeId: '', eventId: '' } }
    );

    isImageReceipt(receipt: any) {
        return typeof receipt?.mimeType === 'string' && receipt.mimeType.startsWith('image/');
    }

    // El atributo download se ignora cross-origin; Supabase respeta ?download=.
    downloadUrl(receipt: any) {
        return `${receipt.url}?download=${encodeURIComponent(receipt.fileName)}`;
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
