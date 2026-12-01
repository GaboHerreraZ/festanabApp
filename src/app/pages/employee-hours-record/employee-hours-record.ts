import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AccordionModule } from 'primeng/accordion';
import { ToastModule } from 'primeng/toast';
import { DatePickerModule } from 'primeng/datepicker';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { apiErrorMessage } from '@core/http/api-error';
import { eventStatusLabel, eventStatusSeverity } from '@core/models/event-status';
import { IEmployeeEvent, IEmployeeEventHour, IHour } from '@core/models/hour';
import { TableSettings } from '@core/models/table-setting';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { LongDatePipe } from '@shared/pipes/long-date.pipe';
import { Table } from '@shared/components/table/table';
import { FormDialog } from '@shared/components/form-dialog/form-dialog';
import { FieldError } from '@shared/components/field-error/field-error';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { AccordionToggleIcon } from '@shared/components/accordion-toggle-icon/accordion-toggle-icon';
import { defaultTimeRange, endOfToday, startBeforeEndValidator } from '@shared/forms/time-range';
import { EventsService } from '../events/events.service';

/** Hours between two instants, never negative. */
function diffHours(start: string | Date, end: string | Date): number {
    if (!start || !end) return 0;
    return Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000);
}

/** Public page (`/employee-hours-record`): an employee looks up their events by cédula and logs hours. */
@Component({
    selector: 'app-employee-hours-record',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, ReactiveFormsModule, ButtonModule, InputTextModule, AccordionModule, ToastModule, DatePickerModule, ConfirmDialogModule, LongDatePipe, DecimalPipe, Table, FormDialog, FieldError, EmptyState, AccordionToggleIcon],
    templateUrl: './employee-hours-record.html'
})
export class EmployeeHoursRecord {
    private readonly destroyRef = inject(DestroyRef);
    private readonly eventService = inject(EventsService);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);

    readonly cc = signal('');
    readonly loading = signal(false);
    readonly searched = signal(false);
    readonly events = signal<IEmployeeEvent[]>([]);
    readonly employeeName = computed(() => this.events()[0]?.employee ?? '');

    /** Events with the derived total so the template does not sum per change-detection pass. */
    readonly eventRows = computed(() => this.events().map((ev) => ({ ev, totalHours: ev.hours.reduce((acc, h) => acc + diffHours(h.startTime, h.endTime), 0) })));

    readonly today = endOfToday();
    readonly getEventStatusLabel = eventStatusLabel;
    readonly getEventStatusSeverity = eventStatusSeverity;

    /** Rows of one event's hours; the event itself travels as the table's parentId. */
    readonly hoursTable: TableSettings<IEmployeeEventHour> = {
        paginator: false,
        minWidth: '40rem',
        emptyMessage: 'No hay horas registradas en este evento.',
        columns: [
            { field: 'startTime', title: 'Fecha', format: 'shortDate' },
            { field: 'startTime', title: 'Hora Inicio', format: 'time' },
            { field: 'endTime', title: 'Hora Fin', format: 'time' },
            { field: 'startTime', title: 'Horas', format: 'decimal', sortable: false, value: (h) => diffHours(h.startTime, h.endTime) },
            { field: 'approved', title: 'Estado', type: 'tag', sortable: false },
            { field: 'observations', title: 'Observaciones', sortable: false, value: (h) => h.observations || '—' }
        ],
        tag: {
            severity: (h) => (h.approved ? 'success' : h.approvedAt ? 'danger' : 'warn'),
            label: (h) => (h.approved ? 'Aprobada' : h.approvedAt ? 'Rechazada' : 'Pendiente')
        },
        actions: [
            // Rejected hours (observations present) can be corrected; approved ones are frozen.
            { id: 'edit', icon: 'pi pi-pencil', severity: 'secondary', tooltip: 'Editar horas', hide: (h) => h.approved || !h.observations?.trim(), action: (h, ctx) => this.openEdit(this.findEvent(ctx.parentId), h) },
            { id: 'delete', icon: 'pi pi-trash', severity: 'danger', tooltip: 'Eliminar', hide: (h) => h.approved, action: (h) => this.deleteHour(h) }
        ]
    };

    readonly hourDialog = signal(false);
    readonly dialogTitle = signal('Agregar Horas');
    private selectedEvent: IEmployeeEvent | null = null;
    private editingHourId: string | null = null;

    readonly form = inject(FormBuilder).nonNullable.group(
        {
            startTime: [defaultTimeRange().startTime, Validators.required],
            endTime: [defaultTimeRange().endTime, Validators.required]
        },
        { validators: startBeforeEndValidator }
    );

    search() {
        const value = this.cc().trim();
        if (!value) {
            this.notify.warn('Ingresa tu número de cédula para continuar.', 'Cédula requerida');
            return;
        }

        this.loading.set(true);
        this.eventService
            .getEmployeeEventsByCc(value)
            .pipe(
                finalize(() => {
                    this.loading.set(false);
                    this.searched.set(true);
                }),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: (events) => this.events.set(events ?? []),
                error: () => {
                    this.events.set([]);
                    this.notify.error('No se pudieron cargar los eventos. Verifica tu cédula.');
                }
            });
    }

    openNew(ev: IEmployeeEvent) {
        this.selectedEvent = ev;
        this.editingHourId = null;
        this.dialogTitle.set('Agregar Horas');
        this.form.reset(defaultTimeRange());
        this.hourDialog.set(true);
    }

    openEdit(ev: IEmployeeEvent, hour: IEmployeeEventHour) {
        this.selectedEvent = ev;
        this.editingHourId = hour._id ?? null;
        this.dialogTitle.set('Editar Horas');
        this.form.reset({ startTime: new Date(hour.startTime), endTime: new Date(hour.endTime) });
        this.hourDialog.set(true);
    }

    deleteHour(hour: IEmployeeEventHour) {
        if (!hour._id) return;

        this.confirm
            .delete('este registro de hora')
            .pipe(
                switchMap(() => this.eventService.deleteHour(hour._id!)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: () => {
                    this.notify.success('Registro eliminado correctamente');
                    this.search();
                },
                error: () => this.notify.error('No se pudo eliminar el registro')
            });
    }

    save() {
        const ev = this.selectedEvent;
        if (!ev || this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const { startTime, endTime } = this.form.getRawValue();
        if (this.hasOverlap(ev, startTime, endTime)) {
            this.notify.error('Las horas registradas se solapan con otro registro del mismo día.');
            return;
        }

        const date = new Date(startTime);
        date.setHours(0, 0, 0, 0);

        const hour = {
            _id: this.editingHourId ?? undefined,
            eventId: ev.eventId,
            employeeId: ev.employeeId,
            employee: ev.employee,
            cc: ev.cc,
            hourPrice: ev.hourPrice ?? 0,
            date,
            startTime,
            endTime
        } as IHour;

        const isEdit = !!this.editingHourId;
        const request$ = isEdit ? this.eventService.editHour(hour) : this.eventService.addNewHour(hour);
        request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.notify.success(isEdit ? 'Hora actualizada correctamente' : 'Hora guardada correctamente');
                this.hourDialog.set(false);
                this.search();
            },
            error: (error: unknown) => this.notify.error(apiErrorMessage(error, 'No se pudo guardar la hora'))
        });
    }

    private findEvent(eventId: string | undefined): IEmployeeEvent {
        const ev = this.events().find((e) => e.eventId === eventId);
        if (!ev) throw new Error(`Evento ${eventId} no está en la lista cargada`);
        return ev;
    }

    private hasOverlap(ev: IEmployeeEvent, start: Date, end: Date): boolean {
        const newStart = start.getTime();
        const newEnd = end.getTime();
        if (newStart >= newEnd) return false;

        return ev.hours.some((h) => {
            if (this.editingHourId && h._id === this.editingHourId) return false;
            const existingStart = new Date(h.startTime).getTime();
            const existingEnd = new Date(h.endTime).getTime();
            return newStart < existingEnd && existingStart < newEnd;
        });
    }
}
