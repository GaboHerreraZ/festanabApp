import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
    selector: 'app-footer',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<div class="layout-footer">
        Festanab by
        <span class="text-primary font-bold hover:underline">GaboGhz</span>
    </div>`
})
export class AppFooter {}
