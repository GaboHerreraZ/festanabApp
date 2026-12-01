import { Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { TabsModule } from 'primeng/tabs';
import { EventsService } from '../../events.service';
import { IEventTotal } from '../../../../core/models/event-total';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { exportToExcel } from '../../../../shared/utils/export-event';
import { MaskPipe } from '../../../../shared/pipes/hide-maks';
import { SelectChangeEvent, SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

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
    imports: [TabsModule, RouterModule, CommonModule, ConfirmDialogModule, ButtonModule, TooltipModule, MaskPipe, SelectModule, FormsModule, ToastModule],
    providers: [MessageService, ConfirmationService],
    standalone: true,
    templateUrl: './event-detail.html'
})
export class EventDetail implements OnInit {
    private readonly activeRoute = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    private readonly messageService = inject(MessageService);
    private readonly confirmationService = inject(ConfirmationService);
    readonly eventService = inject(EventsService);

    readonly eventStatus = [
        { key: 'inQuote', value: 'En Cotización' },
        { key: 'approved', value: 'Cotización Aprobada' },
        { key: 'pending', value: 'Por Liquidar' },
        { key: 'completed', value: 'Finalizado' }
    ];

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

    showTotals: Record<ToggleableTotal, boolean> = {
        totalRentalPrice: false,
        totalHourCost: false,
        totalBillValue: false,
        utility: false
    };

    constructor() {
        effect(() => {
            const id = this.eventService.eventId$();
            if (id) this.loadTotals(id);
        });
    }

    ngOnInit(): void {
        this.activeRoute.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            this.eventService.eventId$.set(params['id']);
        });
    }

    deleteEvent() {
        this.confirmationService.confirm({
            message: 'Se eliminarán todos los datos relacionados al evento, horas, gastos y cotizaciones ¿Está seguro de eliminar el evento: ' + this.totalEvent().description + '?',
            header: 'Confirmar',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Sí',
            rejectLabel: 'No',
            accept: () => {
                this.eventService.deleteEventById(this.eventService.eventId$()).subscribe(() => {
                    this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Evento eliminado correctamente', life: 3000 });
                    this.router.navigate(['/pages/events']);
                });
            }
        });
    }

    exportEvent() {
        this.eventService.getEventById(this.eventService.eventId$()).subscribe((event) => {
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

    toggle(visible: boolean, total: ToggleableTotal) {
        this.showTotals = { ...this.showTotals, [total]: visible };
    }

    updateStatus(change: SelectChangeEvent) {
        const status: string = change.value;
        this.eventService.updateEventStatusById(this.eventService.eventId$(), status).subscribe(() => {
            this.totalEvent.update((t) => ({ ...t, status }));
            this.eventService.eventStatus$.set(status);
            this.eventService.isEventCompleted$.set(status === 'completed');
            this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Estado del evento actualizado correctamente', life: 3000 });
        });
    }

    private loadTotals(id: string) {
        this.eventService
            .getTotalsByEventId(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((totals) => {
                const status = totals.status || 'inQuote';
                this.totalEvent.set({ ...totals, status });
                this.eventService.eventStatus$.set(status);
                this.eventService.isEventCompleted$.set(status === 'completed');
            });
    }
}
