import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TabsModule } from 'primeng/tabs';

@Component({
    selector: 'app-debug',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [TabsModule, RouterModule],
    templateUrl: './debug.html'
})
export class Debug {
    readonly tabs = [{ route: 'hours-calculator', label: 'Cálculo de Horas', icon: 'pi pi-calculator' }];
}
