import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { AppMenuitem } from './app.menuitem';

/** Sidebar model. Keep it in sync with `src/app/pages/pages.routes.ts` when adding a screen. */
const MENU: MenuItem[] = [
    {
        label: 'Home',
        items: [{ label: 'Dashboard', icon: 'pi pi-fw pi-home', routerLink: ['/'] }]
    },
    {
        label: 'Festanab',
        items: [
            { label: 'Eventos', icon: 'pi pi-fw pi-shopping-bag', routerLink: ['/pages/events'] },
            { label: 'Inventario', icon: 'pi pi-fw pi-warehouse', routerLink: ['/pages/inventory'] },
            { label: 'Parametrización', icon: 'pi pi-fw pi-cog', routerLink: ['/pages/settings'] },
            { label: 'Empleados', icon: 'pi pi-fw pi-users', routerLink: ['/pages/employees'] },
            { label: 'Clientes', icon: 'pi pi-fw pi-address-book', routerLink: ['/pages/customers'] }
        ]
    }
];

@Component({
    selector: 'app-menu',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [AppMenuitem],
    template: `
        <ul class="layout-menu">
            @for (item of model; track $index) {
                @if (item.separator) {
                    <li class="menu-separator"></li>
                } @else {
                    <li app-menuitem [item]="item" [index]="$index" [root]="true"></li>
                }
            }
        </ul>
    `
})
export class AppMenu {
    readonly model = MENU;
}
