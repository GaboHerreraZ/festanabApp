import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, Renderer2 } from '@angular/core';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { AppTopbar } from './app.topbar';
import { AppSidebar } from './app.sidebar';
import { AppFooter } from './app.footer';
import { LayoutService } from '../service/layout.service';

/** Authenticated shell: topbar, sidebar, footer, and the single toast / confirm hosts. */
@Component({
    selector: 'app-layout',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [AppTopbar, AppSidebar, RouterModule, AppFooter, ToastModule, ConfirmDialogModule],
    template: `
        <div class="layout-wrapper" [class]="containerClass()">
            <app-topbar></app-topbar>
            <app-sidebar></app-sidebar>
            <div class="layout-main-container">
                <div class="layout-main">
                    <router-outlet></router-outlet>
                </div>
                <app-footer></app-footer>
            </div>
            <div class="layout-mask animate-fadein"></div>
        </div>
        <p-toast />
        <p-confirmdialog [style]="{ width: '450px' }" />
    `
})
export class AppLayout {
    private readonly layoutService = inject(LayoutService);
    private readonly renderer = inject(Renderer2);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);

    private menuOutsideClickListener: (() => void) | null = null;

    readonly containerClass = computed(() => {
        const config = this.layoutService.layoutConfig();
        const state = this.layoutService.layoutState();
        return {
            'layout-wrapper': true,
            'layout-overlay': config.menuMode === 'overlay',
            'layout-static': config.menuMode === 'static',
            'layout-static-inactive': !!state.staticMenuDesktopInactive && config.menuMode === 'static',
            'layout-overlay-active': !!state.overlayMenuActive,
            'layout-mobile-active': !!state.staticMenuMobileActive
        };
    });

    constructor() {
        this.layoutService.overlayOpen$.pipe(takeUntilDestroyed()).subscribe(() => {
            this.menuOutsideClickListener ??= this.renderer.listen('document', 'click', (event: MouseEvent) => {
                if (this.isOutsideClicked(event)) this.hideMenu();
            });

            if (this.layoutService.layoutState().staticMenuMobileActive) document.body.classList.add('blocked-scroll');
        });

        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationEnd),
                takeUntilDestroyed()
            )
            .subscribe(() => this.hideMenu());

        this.destroyRef.onDestroy(() => this.menuOutsideClickListener?.());
    }

    private isOutsideClicked(event: MouseEvent) {
        const sidebarEl = document.querySelector('.layout-sidebar');
        const topbarEl = document.querySelector('.layout-menu-button');
        const target = event.target as Node;

        return !(sidebarEl?.isSameNode(target) || sidebarEl?.contains(target) || topbarEl?.isSameNode(target) || topbarEl?.contains(target));
    }

    private hideMenu() {
        this.layoutService.layoutState.update((prev) => ({ ...prev, overlayMenuActive: false, staticMenuMobileActive: false, menuHoverActive: false }));
        this.menuOutsideClickListener?.();
        this.menuOutsideClickListener = null;
        document.body.classList.remove('blocked-scroll');
    }
}
