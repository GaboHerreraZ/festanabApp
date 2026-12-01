import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, startWith, switchMap } from 'rxjs';

/** `<app-field-error [control]="form.controls.name" message="Nombre es requerido." />` — shown once touched and invalid. */
@Component({
    selector: 'app-field-error',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (show()) {
            <small class="text-red-500">{{ message() }}</small>
        }
    `
})
export class FieldError {
    readonly control = input.required<AbstractControl>();
    readonly message = input.required<string>();

    /** `control.events` also fires on touched/pristine changes, which `statusChanges` does not. */
    readonly show = toSignal(
        toObservable(this.control).pipe(
            switchMap((control) =>
                control.events.pipe(
                    startWith(null),
                    map(() => control.touched && control.invalid)
                )
            )
        ),
        { initialValue: false }
    );
}
