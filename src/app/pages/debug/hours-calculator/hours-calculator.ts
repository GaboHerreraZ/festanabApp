import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToastModule } from 'primeng/toast';
import { NotificationService } from '@core/services/notification';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { endOfToday } from '@shared/forms/time-range';
import { HOUR_AMOUNT_FIELDS, HourAmountsRow } from '@shared/table-settings/hours-table';
import { EventsService } from '../../events/events.service';

interface ResultRow {
    label: string;
    value: number;
    type: 'number' | 'currency';
}

/** What `event/debug-classify-hours` answers: the surcharge buckets plus the days it touched. */
type HourAmountField = (typeof HOUR_AMOUNT_FIELDS)[number];
type ClassifiedHours = Partial<Pick<HourAmountsRow, HourAmountField>> & { coveredDays?: unknown[]; auxiliaryTrasport?: number };

const BUCKET_ROWS: { label: string; field: HourAmountField; type: ResultRow['type'] }[] = [
    { label: 'Horas Ordinarias', field: 'hrsOrd', type: 'number' },
    { label: 'Valor Horas Ordinarias', field: 'valHrsOrd', type: 'currency' },
    { label: 'Horas Extras Diurnas', field: 'hrsExtDia', type: 'number' },
    { label: 'Valor Horas Extras Diurnas', field: 'valExtDia', type: 'currency' },
    { label: 'Horas Nocturnas Ordinarias', field: 'hrsNoc', type: 'number' },
    { label: 'Valor Horas Nocturnas Ordinarias', field: 'valHrsNoc', type: 'currency' },
    { label: 'Horas Extras Nocturnas', field: 'hrsExtNoc', type: 'number' },
    { label: 'Valor Horas Extras Nocturnas', field: 'valExtNoc', type: 'currency' },
    { label: 'Horas Diurnas Dominicales', field: 'hrsDomDia', type: 'number' },
    { label: 'Valor Horas Diurnas Dominicales', field: 'valDomDia', type: 'currency' },
    { label: 'Horas Extra Diurnas Dominicales', field: 'hrsExtDomDia', type: 'number' },
    { label: 'Valor Horas Extra Diurnas Dominicales', field: 'valExtDomDia', type: 'currency' },
    { label: 'Horas Nocturnas Dominicales', field: 'hrsDomNoc', type: 'number' },
    { label: 'Valor Horas Nocturnas Dominicales', field: 'valDomNoc', type: 'currency' },
    { label: 'Horas Extras Nocturnas Dominicales', field: 'hrsExtDomNoc', type: 'number' },
    { label: 'Valor Horas Extras Nocturnas Dominicales', field: 'valExtDomNoc', type: 'currency' }
];

/** Debug UI over the API's hour classifier; the math itself lives in the backend. */
@Component({
    selector: 'app-hours-calculator',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveFormsModule, ButtonModule, DatePickerModule, InputNumberModule, ToastModule, CopPipe, DecimalPipe],
    templateUrl: './hours-calculator.html'
})
export class HoursCalculator {
    private readonly destroyRef = inject(DestroyRef);
    private readonly eventService = inject(EventsService);
    private readonly notify = inject(NotificationService);

    readonly loading = signal(false);
    readonly result = signal<ResultRow[] | null>(null);
    readonly total = signal(0);

    readonly today = endOfToday();

    readonly form = inject(FormBuilder).nonNullable.group({
        startTime: [this.at(8), Validators.required],
        endTime: [this.at(17), Validators.required],
        hourPrice: [50000, [Validators.required, Validators.min(0)]]
    });

    calculate() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const { startTime, endTime, hourPrice } = this.form.getRawValue();
        this.loading.set(true);
        this.eventService
            .debugClassifyHours({ startTime: this.toIsoWithOffset(startTime), endTime: this.toIsoWithOffset(endTime), hourPrice: Number(hourPrice) })
            .pipe(
                finalize(() => this.loading.set(false)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: (res) => this.applyResult(res as ClassifiedHours | null),
                error: () => this.notify.error('No se pudo calcular las horas.')
            });
    }

    private applyResult(data: ClassifiedHours | null) {
        if (!data) {
            this.result.set([]);
            this.total.set(0);
            return;
        }

        this.result.set([
            ...BUCKET_ROWS.map((row) => ({ label: row.label, type: row.type, value: data[row.field] ?? 0 })),
            { label: 'Días Cubiertos (Bogotá)', value: data.coveredDays?.length ?? 0, type: 'number' },
            // Aislado: sin empleado no se puede aplicar la regla de un auxilio por día.
            { label: 'Auxilio Transporte (aislado)', value: data.auxiliaryTrasport ?? 0, type: 'currency' }
        ]);
        this.total.set(data.total ?? 0);
    }

    /** Local time with its offset, so the API classifies in the user's zone. */
    private toIsoWithOffset(date: Date): string {
        const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
        const offsetMin = -date.getTimezoneOffset();
        const sign = offsetMin >= 0 ? '+' : '-';
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(offsetMin / 60)}:${pad(offsetMin % 60)}`;
    }

    private at(hour: number): Date {
        const d = new Date();
        d.setHours(hour, 0, 0, 0);
        return d;
    }
}
