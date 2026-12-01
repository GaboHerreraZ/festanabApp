import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { AccordionModule } from 'primeng/accordion';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { IEmployeeHours, IHour } from '@core/models/hour';
import { IEmployee } from '@core/models/employee';
import { apiErrorMessage } from '@core/http/api-error';
import { NotificationService } from '@core/services/notification';
import { ConfirmService } from '@core/services/confirm';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { FormDialog } from '@shared/components/form-dialog/form-dialog';
import { FieldError } from '@shared/components/field-error/field-error';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { AccordionToggleIcon } from '@shared/components/accordion-toggle-icon/accordion-toggle-icon';
import { refreshable } from '@shared/utils/refreshable';
import { defaultTimeRange, endOfToday, startBeforeEndValidator } from '@shared/forms/time-range';
import { HOUR_AMOUNT_FIELDS } from '@shared/table-settings/hours-table';
import { EventsService } from '../../../../events.service';
import { EmployeeHours } from './components/employee-hours/employee-hours';

const HOUR_COUNT_FIELDS = HOUR_AMOUNT_FIELDS.filter((f) => f.startsWith('hrs'));

/** Hours tab: one accordion panel per employee with their records, plus the new/edit and reject dialogs. */
@Component({
    selector: 'app-labour',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        FormsModule,
        ReactiveFormsModule,
        ButtonModule,
        AutoCompleteModule,
        DatePickerModule,
        InputTextModule,
        DialogModule,
        AccordionModule,
        InputNumberModule,
        TextareaModule,
        EmployeeHours,
        CopPipe,
        DecimalPipe,
        FormDialog,
        FieldError,
        EmptyState,
        AccordionToggleIcon
    ],
    templateUrl: './labour.html'
})
export class Labour {
    private readonly destroyRef = inject(DestroyRef);
    private readonly fb = inject(FormBuilder);
    private readonly notify = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    readonly eventService = inject(EventsService);

    readonly eventId = input.required<string>();
    readonly employees = input<IEmployee[]>([]);

    readonly isCompleted = this.eventService.isEventCompleted$;

    private readonly refresh$ = new Subject<void>();
    readonly employeesHours = refreshable(this.eventId, this.refresh$, (id) => this.eventService.getHoursByEventId(id), [] as IEmployeeHours[]);
    /** Per-employee totals derived once per load instead of per change-detection pass. */
    readonly rows = computed(() => this.employeesHours().map((emp) => ({ emp, totalHours: this.employeeTotalHours(emp), totalAmount: this.employeeTotalAmount(emp) })));
    readonly eventTotal = computed(() => this.rows().reduce((acc, row) => acc + row.totalAmount, 0));

    readonly today = endOfToday();

    readonly timeDialog = signal(false);
    readonly detailTitle = signal('');

    readonly rejectDialog = signal(false);
    readonly rejectObservations = signal('');
    private rejectTarget: IHour | null = null;

    readonly form = this.fb.group(
        {
            _id: [''],
            employee: [null as { name: string; cc: string } | null, Validators.required],
            cc: [{ value: '', disabled: true }],
            hourPrice: [{ value: 0, disabled: true }],
            startTime: [defaultTimeRange().startTime, Validators.required],
            endTime: [defaultTimeRange().endTime as Date | null, Validators.required],
            employeeId: ['']
        },
        { validators: startBeforeEndValidator }
    );

    private employeeTotalHours(emp: IEmployeeHours): number {
        return emp.horas.reduce((acc, h) => acc + HOUR_COUNT_FIELDS.reduce((sum, field) => sum + (h[field] || 0), 0), 0);
    }

    private employeeTotalAmount(emp: IEmployeeHours): number {
        return emp.horas.reduce((acc, h) => acc + (h.total || 0), 0);
    }

    openNewForEmployee(emp: IEmployeeHours) {
        this.detailTitle.set('Nuevo Registro');
        this.form.reset({ ...defaultTimeRange(), _id: '', employee: { name: emp.employee, cc: emp.cc }, cc: emp.cc, employeeId: emp.employeeId, hourPrice: this.findEmployeeHourPrice(emp.employeeId) });
        this.timeDialog.set(true);
    }

    openEdit(item: IHour, emp: IEmployeeHours) {
        this.detailTitle.set('Editar Registro');
        this.form.reset({
            _id: item._id,
            employee: { name: emp.employee, cc: emp.cc },
            cc: emp.cc,
            employeeId: item.employeeId,
            hourPrice: item.hourPrice,
            startTime: new Date(item.startTime),
            endTime: item.endTime ? new Date(item.endTime) : null
        });
        this.timeDialog.set(true);
    }

    closeDialog() {
        this.timeDialog.set(false);
    }

    saveItem() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const raw = this.form.getRawValue();
        const startTime = raw.startTime ?? new Date();
        const date = new Date(startTime);
        date.setHours(0, 0, 0, 0);

        // The surcharge buckets are computed by the API on add/edit; the client only sends the shift.
        const hour = {
            _id: raw._id || undefined,
            eventId: this.eventId(),
            employeeId: raw.employeeId ?? '',
            employee: raw.employee?.name ?? '',
            cc: raw.cc ?? '',
            hourPrice: raw.hourPrice ?? 0,
            date,
            startTime,
            endTime: raw.endTime ?? undefined
        } as IHour;

        const request$ = hour._id ? this.eventService.editHour(hour) : this.eventService.addNewHour(hour);
        request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.notify.success(hour._id ? 'Hora actualizada correctamente' : 'Hora guardada correctamente');
                this.timeDialog.set(false);
                this.refresh$.next();
                this.eventService.refreshTotals();
            },
            error: (error: unknown) => this.notify.error(apiErrorMessage(error, 'No se pudo guardar la hora'))
        });
    }

    setHourApproval(item: IHour, approved: boolean) {
        if (!approved) {
            this.openRejectDialog(item);
            return;
        }
        this.callApproval(item, true);
    }

    openRejectDialog(item: IHour) {
        this.rejectTarget = item;
        this.rejectObservations.set('');
        this.rejectDialog.set(true);
    }

    closeRejectDialog() {
        this.rejectDialog.set(false);
        this.rejectTarget = null;
        this.rejectObservations.set('');
    }

    confirmReject() {
        if (!this.rejectTarget) return;
        this.callApproval(this.rejectTarget, false, this.rejectObservations().trim());
    }

    deleteItem(item: IHour, emp: IEmployeeHours) {
        this.confirm
            .delete(`el registro de hora de ${emp.employee}`)
            .pipe(
                switchMap(() => this.eventService.deleteHour(item._id)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(() => {
                this.notify.success('Registro eliminado correctamente');
                this.refresh$.next();
                this.eventService.refreshTotals();
            });
    }

    private callApproval(item: IHour, approved: boolean, observations?: string) {
        this.eventService
            .setHourApproval(item._id, approved, observations)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.notify.success(approved ? 'Hora aprobada correctamente' : 'Hora rechazada correctamente');
                    if (!approved) this.closeRejectDialog();
                    this.refresh$.next();
                },
                error: (error: unknown) => this.notify.error(apiErrorMessage(error, 'No se pudo actualizar el estado'))
            });
    }

    private findEmployeeHourPrice(employeeId: string): number {
        return this.employees().find((e) => e._id === employeeId)?.hourPrice ?? 0;
    }
}
