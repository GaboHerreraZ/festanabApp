import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, startWith, switchMap } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

/**
 * Modal with the standard Cancelar / Guardar footer. Project the `<form [formGroup]>` with its
 * fields as content: `formControlName` resolves its group where it is declared, so the form element
 * has to live in the page template, not here.
 */
@Component({
    selector: 'app-form-dialog',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DialogModule, ButtonModule],
    template: `
        <p-dialog [visible]="visible()" (visibleChange)="visible.set($event)" [style]="{ width: width() }" [header]="header()" [modal]="true">
            <ng-content />
            <ng-template #footer>
                <p-button label="Cancelar" icon="pi pi-times" text (click)="visible.set(false)" />
                <p-button label="Guardar" icon="pi pi-check" [disabled]="invalid()" (click)="save.emit()" />
            </ng-template>
        </p-dialog>
    `
})
export class FormDialog {
    readonly visible = model.required<boolean>();
    readonly header = input.required<string>();
    /** Only read for the Guardar button state; the form directive stays in the projected content. */
    readonly form = input.required<FormGroup>();
    readonly width = input('450px');

    readonly save = output<void>();

    /** Tracks validity through `statusChanges`, so the button updates under OnPush. */
    readonly invalid = toSignal(
        toObservable(this.form).pipe(
            switchMap((form) =>
                form.statusChanges.pipe(
                    startWith(form.status),
                    map(() => form.invalid)
                )
            )
        ),
        { initialValue: false }
    );
}
