import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Plus / minus icon for `<p-accordion-header>`:
 * `<ng-template #toggleicon let-active="active"><app-accordion-toggle-icon [active]="active" /></ng-template>`
 */
@Component({
    selector: 'app-accordion-toggle-icon',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<i [class]="active() ? 'pi pi-minus' : 'pi pi-plus'"></i>`
})
export class AccordionToggleIcon {
    readonly active = input.required<boolean>();
}
