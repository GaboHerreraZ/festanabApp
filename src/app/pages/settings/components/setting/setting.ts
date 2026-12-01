import { Component, inject, OnDestroy } from '@angular/core';
import { IconFieldModule } from 'primeng/iconfield';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SettingService } from '../../settings.service';
import { BehaviorSubject, catchError, of, Subject, switchMap, takeUntil, tap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { NotificationService } from '@core/services/notification';

@Component({
    selector: 'app-setting',
    imports: [CommonModule, IconFieldModule, InputTextModule, InputNumberModule, FormsModule, ButtonModule, ReactiveFormsModule],
    standalone: true,
    templateUrl: './setting.html'
})
export class Setting implements OnDestroy {
    refresh$ = new BehaviorSubject<void>(undefined);
    destroy$ = new Subject<void>();
    private readonly notify = inject(NotificationService);

    settingService = inject(SettingService);

    settings$ = this.refresh$.pipe(
        switchMap(() =>
            this.settingService.getSettings().pipe(
                takeUntil(this.destroy$),
                tap((settings) => this.form.patchValue(settings)),
                catchError(() => {
                    this.notify.error('Error cargando porcentajes');
                    return of(null);
                })
            )
        )
    );
    settings = toSignal(this.settings$, { initialValue: null });
    form!: FormGroup;

    constructor(private fb: FormBuilder) {
        this.setForm();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    saveSettings() {
        const data = this.form.getRawValue();

        this.settingService
            .updateSettings(data)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.refresh$.next();
                    this.notify.success('Horas guardadas correctamente');
                }
            });
    }

    private setForm() {
        this.form = this.fb.group({
            daytimeOvertimeHour: [0, [Validators.required, Validators.min(0)]],
            regularNighttimeHour: [0, [Validators.required, Validators.min(0)]],
            nighttimeOvertimeHour: [0, [Validators.required, Validators.min(0)]],
            sundayAndHolidayHour: [0, [Validators.required, Validators.min(0)]],
            daytimeOvertimeSundayHoliday: [0, [Validators.required, Validators.min(0)]],
            nighttimeOvertimeSundayHoliday: [0, [Validators.required, Validators.min(0)]],
            nightWorkSundayHoliday: [0, [Validators.required, Validators.min(0)]],
            auxiliaryTrasport: [0, [Validators.required, Validators.min(0)]],
            _id: ['']
        });
    }
}
