import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { RippleModule } from 'primeng/ripple';
import { MenuItem } from 'primeng/api';
import { LayoutService } from '../service/layout.service';

/** One sidebar entry (root group or leaf link); recursive for `item.items`. */
@Component({
    // eslint-disable-next-line @angular-eslint/component-selector
    selector: '[app-menuitem]',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterModule, RippleModule],
    host: {
        '[class.layout-root-menuitem]': 'root()',
        '[class.active-menuitem]': 'active() && !root()'
    },
    template: `
        @let entry = item();
        @if (entry.visible !== false) {
            @if (root()) {
                <div class="layout-menuitem-root-text">{{ entry.label }}</div>
            }
            @if (!entry.routerLink || entry.items) {
                <a [attr.href]="entry.url" (click)="itemClick($event)" [class]="entry.styleClass" [attr.target]="entry.target" tabindex="0" pRipple>
                    <i [class]="entry.icon + ' layout-menuitem-icon'"></i>
                    <span class="layout-menuitem-text">{{ entry.label }}</span>
                    @if (entry.items) {
                        <i class="pi pi-fw pi-angle-down layout-submenu-toggler"></i>
                    }
                </a>
            } @else {
                <a
                    (click)="itemClick($event)"
                    [class]="entry.styleClass"
                    [routerLink]="entry.routerLink"
                    routerLinkActive="active-route"
                    [routerLinkActiveOptions]="entry.routerLinkActiveOptions || { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' }"
                    [fragment]="entry.fragment"
                    [queryParamsHandling]="entry.queryParamsHandling"
                    [preserveFragment]="entry.preserveFragment"
                    [skipLocationChange]="entry.skipLocationChange"
                    [replaceUrl]="entry.replaceUrl"
                    [state]="entry.state"
                    [queryParams]="entry.queryParams"
                    [attr.target]="entry.target"
                    tabindex="0"
                    pRipple
                >
                    <i [class]="entry.icon + ' layout-menuitem-icon'"></i>
                    <span class="layout-menuitem-text">{{ entry.label }}</span>
                </a>
            }
            @if (entry.items && (root() || active())) {
                <ul>
                    @for (child of entry.items; track $index) {
                        <li app-menuitem [item]="child" [index]="$index" [parentKey]="key()" [class]="child['badgeClass']"></li>
                    }
                </ul>
            }
        }
    `
})
export class AppMenuitem implements OnInit {
    private readonly router = inject(Router);
    private readonly layoutService = inject(LayoutService);

    readonly item = input.required<MenuItem>();
    readonly index = input.required<number>();
    readonly root = input<boolean>(false);
    readonly parentKey = input<string>('');

    readonly active = signal(false);

    readonly key = computed(() => (this.parentKey() ? `${this.parentKey()}-${this.index()}` : String(this.index())));

    constructor() {
        // Another item was activated: stay open only if we are it or one of its ancestors.
        this.layoutService.menuSource$.pipe(takeUntilDestroyed()).subscribe((value) => {
            const key = this.key();
            if (value.routeEvent) {
                this.active.set(value.key === key || value.key.startsWith(key + '-'));
            } else if (value.key !== key && !value.key.startsWith(key + '-')) {
                this.active.set(false);
            }
        });

        this.layoutService.resetSource$.pipe(takeUntilDestroyed()).subscribe(() => this.active.set(false));

        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationEnd),
                takeUntilDestroyed()
            )
            .subscribe(() => this.updateActiveStateFromRoute());
    }

    ngOnInit() {
        this.updateActiveStateFromRoute();
    }

    itemClick(event: Event) {
        const item = this.item();
        if (item.disabled) {
            event.preventDefault();
            return;
        }

        item.command?.({ originalEvent: event, item });

        if (item.items) this.active.update((active) => !active);

        this.layoutService.onMenuStateChange({ key: this.key() });
    }

    private updateActiveStateFromRoute() {
        const link = this.item().routerLink;
        if (!link) return;

        const isActive = this.router.isActive(link[0], { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' });
        if (isActive) this.layoutService.onMenuStateChange({ key: this.key(), routeEvent: true });
    }
}
