import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { filter, map, merge, switchMap } from 'rxjs';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { TabsModule } from 'primeng/tabs';
import { EventsService } from '../../events.service';
import { IEventTotal } from '../../../../core/models/event-total';
import { EVENT_STATUS_OPTIONS, EventStatus, eventStatusMeta, isEventStatus } from '@core/models/event-status';
import { DatePipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { exportToExcel } from '../../../../shared/utils/export-event';
import { MaskPipe } from '@shared/pipes/mask.pipe';
import { SelectChangeEvent, SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { LongDatePipe } from '@shared/pipes/long-date.pipe';

const EMPTY_TOTALS: IEventTotal = {
    _id: '',
    date: new Date(),
    description: '',
    name: '',
    owner: '',
    phoneNumber: 0,
    time: new Date(),
    totalBillValue: 0,
    totalCostPrice: 0,
    totalHourCost: 0,
    totalRentalPrice: 0,
    status: 'inQuote'
};

type ToggleableTotal = 'totalRentalPrice' | 'totalHourCost' | 'totalBillValue' | 'utility';

@Component({
    selector: 'app-event-detail',
    imports: [TabsModule, RouterModule, DatePipe, ButtonModule, TooltipModule, MaskPipe, SelectModule, FormsModule, CopPipe, LongDatePipe],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './event-detail.html'
})
export class EventDetail implements OnInit {
    private readonly activeRoute = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    readonly eventService = inject(EventsService);

    readonly eventStatus = EVENT_STATUS_OPTIONS;

    readonly tabs = [
        { route: 'quote', label: 'Cotización', icon: 'pi pi-calculator' },
        { route: 'bills', label: 'Gastos', icon: 'pi pi-receipt' },
        { route: 'work-record', label: 'Registro de Trabajo', icon: 'pi pi-calendar-clock' },
        { route: 'customer-quote', label: 'Historial Cotizaciones Cliente', icon: 'pi pi-receipt' }
    ];

    readonly totalEvent = signal<IEventTotal>(EMPTY_TOTALS);

    readonly utility = computed(() => {
        const t = this.totalEvent();
        return t.totalRentalPrice - t.totalHourCost - t.totalBillValue;
    });

    readonly isCompleted = computed(() => this.totalEvent().status === 'completed');

    readonly statusBorder = computed(() => `2px solid ${eventStatusMeta(this.totalEvent().status).border}`);

    readonly showTotals = signal<Record<ToggleableTotal, boolean>>({
        totalRentalPrice: false,
        totalHourCost: false,
        totalBillValue: false,
        utility: false
    });

    constructor() {
        // Totals reload when the event changes and whenever a tab asks for it (items, bills, hours).
        const eventId$ = toObservable(this.eventService.eventId$).pipe(filter((id) => !!id));
        merge(
            eventId$,
            this.eventService.totalsRefresh$.pipe(
                map(() => this.eventService.eventId$()),
                filter((id) => !!id)
            )
        )
            .pipe(
                switchMap((id) => this.eventService.getTotalsByEventId(id)),
                takeUntilDestroyed()
            )
            .subscribe((totals) => this.applyTotals(totals));
    }

    ngOnInit(): void {
        this.activeRoute.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            this.eventService.eventId$.set(params['id']);
        });
    }

    deleteEvent() {
        this.confirm.confirm('Se eliminarán todos los datos relacionados al evento, horas, gastos y cotizaciones ¿Está seguro de eliminar el evento: ' + this.totalEvent().description + '?').subscribe(() => {
            this.eventService
                .deleteEventById(this.eventService.eventId$())
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe(() => {
                    this.notify.success('Evento eliminado correctamente');
                    this.router.navigate(['/pages/events']);
                });
        });
    }

    exportEvent() {
        this.eventService
            .getEventById(this.eventService.eventId$())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((event) => {
                const totals = this.totalEvent();
                const exportData = {
                    description: totals.description,
                    date: totals.date,
                    time: totals.time,
                    owner: totals.owner,
                    sections: event.section.filter((s) => s.type === 'client')
                };

                exportToExcel(exportData as any);
            });
    }

    toggle(total: ToggleableTotal) {
        this.showTotals.update((current) => ({ ...current, [total]: !current[total] }));
    }

    updateStatus(change: SelectChangeEvent) {
        const status: EventStatus = change.value;
        this.eventService
            .updateEventStatusById(this.eventService.eventId$(), status)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.totalEvent.update((t) => ({ ...t, status }));
                this.eventService.eventStatus$.set(status);
                this.eventService.isEventCompleted$.set(status === 'completed');
                this.notify.success('Estado del evento actualizado correctamente');
            });
    }

    private applyTotals(totals: IEventTotal) {
        const status: EventStatus = isEventStatus(totals.status) ? totals.status : 'inQuote';
        this.totalEvent.set({ ...totals, status });
        this.eventService.eventStatus$.set(status);
        this.eventService.isEventCompleted$.set(status === 'completed');
    }
}
