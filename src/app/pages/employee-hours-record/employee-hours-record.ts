import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, signal } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AccordionModule } from 'primeng/accordion';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject, takeUntil } from 'rxjs';
import { apiErrorMessage } from '../../core/http/api-error';
import { eventStatusLabel, eventStatusSeverity } from '@core/models/event-status';
import { EventsService } from '../events/events.service';
import { IEmployeeEvent, IEmployeeEventHour } from '../../core/models/hour';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { LongDatePipe } from '@shared/pipes/long-date.pipe';
import { Table } from '@shared/components/table/table';
import { TableSettings } from '@core/models/table-setting';

@Component({
    selector: 'app-employee-hours-record',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, ButtonModule, InputTextModule, AccordionModule, ToastModule, DialogModule, DatePickerModule, ConfirmDialogModule, LongDatePipe, Table],
    templateUrl: './employee-hours-record.html'
})
export class EmployeeHoursRecord implements OnDestroy {
    private destroy$ = new Subject<void>();
    private eventService = inject(EventsService);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    private fb = inject(FormBuilder);

    cc = signal<string>('');
    loading = signal<boolean>(false);
    searched = signal<boolean>(false);
    events = signal<IEmployeeEvent[]>([]);
    employeeName = signal<string>('');
    employeeId = signal<string>('');

    /** Rows of one event's hours; the event itself travels as the table's parentId. */
    readonly hoursTable: TableSettings<IEmployeeEventHour> = {
        paginator: false,
        minWidth: '40rem',
        emptyMessage: 'No hay horas registradas en este evento.',
        columns: [
            { field: 'startTime', title: 'Fecha', format: 'shortDate' },
            { field: 'startTime', title: 'Hora Inicio', format: 'time' },
            { field: 'endTime', title: 'Hora Fin', format: 'time' },
            { field: 'startTime', title: 'Horas', format: 'decimal', sortable: false, value: (h) => this.diffHours(h.startTime, h.endTime) },
            { field: 'approved', title: 'Estado', type: 'tag', sortable: false },
            { field: 'observations', title: 'Observaciones', sortable: false, value: (h) => h.observations || '—' }
        ],
        tag: { severity: (h) => this.getHourSeverity(h), label: (h) => this.getHourLabel(h) },
        actions: [
            { id: 'edit', icon: 'pi pi-pencil', severity: 'secondary', tooltip: 'Editar horas', hide: (h) => !this.canEdit(h), action: (h, ctx) => this.openEdit(this.findEvent(ctx.parentId), h) },
            { id: 'delete', icon: 'pi pi-trash', severity: 'danger', tooltip: 'Eliminar', hide: (h) => !this.canDelete(h), action: (h) => this.deleteHour(h) }
        ]
    };

    hourDialog = false;
    dialogTitle = 'Agregar Horas';
    today: Date = (() => {
        const d = new Date();
        d.setHours(23, 59, 59, 999);
        return d;
    })();
    selectedEvent: IEmployeeEvent | null = null;
    editingHourId: string | null = null;
    form!: FormGroup;

    constructor() {
        this.setForm();
    }

    search() {
        const value = this.cc().trim();
        if (!value) {
            this.notify.warn('Ingresa tu número de cédula para continuar.', 'Cédula requerida');
            return;
        }

        this.loading.set(true);
        this.eventService
            .getEmployeeEventsByCc(value)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res) => {
                    const list = res ?? [];
                    this.events.set(list);
                    this.employeeName.set(list[0]?.employee ?? '');
                    this.employeeId.set(list[0]?.employeeId ?? '');
                    this.searched.set(true);
                    this.loading.set(false);
                },
                error: () => {
                    this.events.set([]);
                    this.searched.set(true);
                    this.loading.set(false);
                    this.notify.error('No se pudieron cargar los eventos. Verifica tu cédula.');
                }
            });
    }

    eventTotalHours(ev: IEmployeeEvent): number {
        return ev.hours.reduce((acc, h) => acc + this.diffHours(h.startTime, h.endTime), 0);
    }

    diffHours(start: string | Date, end: string | Date): number {
        if (!start || !end) return 0;
        const ms = new Date(end).getTime() - new Date(start).getTime();
        return Math.max(0, ms / (1000 * 60 * 60));
    }

    getHourSeverity(hour: IEmployeeEventHour): 'success' | 'danger' | 'warn' {
        if (hour.approved) return 'success';
        if (!hour.approved && hour.approvedAt) return 'danger';
        return 'warn';
    }

    getHourLabel(hour: IEmployeeEventHour): string {
        if (hour.approved) return 'Aprobada';
        if (!hour.approved && hour.approvedAt) return 'Rechazada';
        return 'Pendiente';
    }

    readonly getEventStatusLabel = eventStatusLabel;

    readonly getEventStatusSeverity = eventStatusSeverity;

    openNew(ev: IEmployeeEvent) {
        this.selectedEvent = ev;
        this.editingHourId = null;
        this.dialogTitle = 'Agregar Horas';
        this.resetForm(ev);
        this.hourDialog = true;
    }

    private findEvent(eventId: string | undefined): IEmployeeEvent {
        const ev = this.events().find((e) => e.eventId === eventId);
        if (!ev) throw new Error(`Evento ${eventId} no está en la lista cargada`);
        return ev;
    }

    openEdit(ev: IEmployeeEvent, hour: IEmployeeEventHour) {
        this.selectedEvent = ev;
        this.editingHourId = hour._id ?? (hour as any).id ?? null;
        this.dialogTitle = 'Editar Horas';
        this.form.reset({
            startTime: hour.startTime ? new Date(hour.startTime) : null,
            endTime: hour.endTime ? new Date(hour.endTime) : null
        });
        this.hourDialog = true;
    }

    canEdit(hour: IEmployeeEventHour): boolean {
        return !hour.approved && !!hour.observations?.trim();
    }

    canDelete(hour: IEmployeeEventHour): boolean {
        return !hour.approved;
    }

    deleteHour(hour: IEmployeeEventHour) {
        const id = hour._id ?? (hour as any).id;
        if (!id) return;

        this.confirm.delete('este registro de hora').subscribe(() => {
            this.eventService
                .deleteHour(id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.notify.success('Registro eliminado correctamente');
                        this.search();
                    },
                    error: () => {
                        this.notify.error('No se pudo eliminar el registro');
                    }
                });
        });
    }

    closeDialog() {
        this.hourDialog = false;
        this.selectedEvent = null;
        this.editingHourId = null;
    }

    save() {
        if (!this.selectedEvent || this.form.invalid) return;

        const raw = this.form.getRawValue();
        const ev = this.selectedEvent;

        if (this.hasOverlap(ev, raw.startTime, raw.endTime)) {
            this.notify.error('Las horas registradas se solapan con otro registro del mismo día.');
            return;
        }

        const startDate = raw.startTime ? new Date(raw.startTime) : new Date();
        const dateOnly = new Date(startDate);
        dateOnly.setHours(0, 0, 0, 0);

        const payload: any = {
            eventId: ev.eventId,
            employeeId: ev.employeeId,
            employee: ev.employee,
            cc: ev.cc,
            hourPrice: ev.hourPrice ?? 0,
            date: dateOnly,
            startTime: raw.startTime,
            endTime: raw.endTime
        };

        const isEdit = !!this.editingHourId;
        const request$ = isEdit ? this.eventService.editHour({ ...payload, _id: this.editingHourId } as any) : this.eventService.addNewHour(payload);

        request$.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.notify.success(isEdit ? 'Hora actualizada correctamente' : 'Hora guardada correctamente');
                this.closeDialog();
                this.search();
            },
            error: (error: unknown) => {
                this.notify.error(apiErrorMessage(error, 'No se pudo guardar la hora'));
            }
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private setForm() {
        const start = new Date();
        start.setHours(6, 0, 0, 0);
        const end = new Date();
        end.setHours(7, 0, 0, 0);

        this.form = this.fb.group(
            {
                startTime: [start, Validators.required],
                endTime: [end, Validators.required]
            },
            { validators: this.startBeforeEndValidator }
        );
    }

    private resetForm(_ev: IEmployeeEvent) {
        const start = new Date();
        start.setHours(6, 0, 0, 0);
        const end = new Date();
        end.setHours(7, 0, 0, 0);
        this.form.reset({ startTime: start, endTime: end });
    }

    private startBeforeEndValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
        const start = group.get('startTime')?.value;
        const end = group.get('endTime')?.value;
        if (!start || !end) return null;
        return new Date(start).getTime() > new Date(end).getTime() ? { startAfterEnd: true } : null;
    };

    private hasOverlap(ev: IEmployeeEvent, start: Date | string, end: Date | string): boolean {
        const newStart = new Date(start).getTime();
        const newEnd = new Date(end).getTime();
        if (!newStart || !newEnd || newStart >= newEnd) return false;

        return ev.hours.some((h: IEmployeeEventHour) => {
            const hourId = h._id ?? (h as any).id;
            if (this.editingHourId && hourId === this.editingHourId) return false;

            const existingStart = new Date(h.startTime).getTime();
            const existingEnd = new Date(h.endTime).getTime();
            if (!existingStart || !existingEnd) return false;

            return newStart < existingEnd && existingStart < newEnd;
        });
    }
}
