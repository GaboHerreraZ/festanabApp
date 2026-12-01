import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, startWith, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { Setting as SettingModel } from '@core/models/setting';
import { NotificationService } from '@core/services/notification';
import { FieldError } from '@shared/components/field-error/field-error';
import { SettingsService } from '../../settings.service';

/** Surcharge rates and the transport allowance used by the API's hour classification. */
@Component({
    selector: 'app-setting',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveFormsModule, InputNumberModule, ButtonModule, FieldError],
    templateUrl: './setting.html'
})
export class Setting {
    private readonly destroyRef = inject(DestroyRef);
    private readonly notify = inject(NotificationService);
    private readonly settingsService = inject(SettingsService);

    private readonly refresh$ = new Subject<void>();

    readonly form = inject(FormBuilder).nonNullable.group({
        daytimeOvertimeHour: [0, [Validators.required, Validators.min(0)]],
        regularNighttimeHour: [0, [Validators.required, Validators.min(0)]],
        nighttimeOvertimeHour: [0, [Validators.required, Validators.min(0)]],
        sundayAndHolidayHour: [0, [Validators.required, Validators.min(0)]],
        daytimeOvertimeSundayHoliday: [0, [Validators.required, Validators.min(0)]],
        nighttimeOvertimeSundayHoliday: [0, [Validators.required, Validators.min(0)]],
        nightWorkSundayHoliday: [0, [Validators.required, Validators.min(0)]],
        auxiliaryTrasport: [0, [Validators.required, Validators.min(0)]]
    });

    private settingId = '';

    constructor() {
        this.refresh$
            .pipe(
                startWith(undefined),
                switchMap(() => this.settingsService.getSettings()),
                takeUntilDestroyed()
            )
            .subscribe({
                next: (settings) => {
                    this.settingId = settings._id;
                    this.form.patchValue(settings);
                },
                error: () => this.notify.error('Error cargando porcentajes')
            });
    }

    saveSettings() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const settings: SettingModel = { ...this.form.getRawValue(), _id: this.settingId };
        this.settingsService
            .updateSettings(settings)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.refresh$.next();
                this.notify.success('Porcentajes guardados correctamente');
            });
    }
}
