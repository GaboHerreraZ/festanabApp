import { Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/** `<app-field-error [control]="form.controls.name" message="Nombre es requerido." />` — shown once touched and invalid. */
@Component({
    selector: 'app-field-error',
    standalone: true,
    template: `
        @if (control().touched && control().invalid) {
            <small class="text-red-500">{{ message() }}</small>
        }
    `
})
export class FieldError {
    readonly control = input.required<AbstractControl>();
    readonly message = input.required<string>();
}
