import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Observable } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { DashboardCards, DashboardChart } from '@core/models/dashboard';
import { CopPipe } from '@shared/pipes/cop.pipe';
import { LayoutService } from '../../layout/service/layout.service';
import { DashboardService } from './dashboard.service';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** A loadable dashboard block: its data plus a loading flag for the skeleton. */
interface Block<T> {
    data: WritableSignal<T | null>;
    loading: WritableSignal<boolean>;
}

@Component({
    selector: 'app-dashboard',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, ButtonModule, ChartModule, SelectModule, SkeletonModule, CopPipe],
    templateUrl: './dashboard.html'
})
export class Dashboard {
    private readonly destroyRef = inject(DestroyRef);
    private readonly dashboardService = inject(DashboardService);
    private readonly layoutService = inject(LayoutService);

    readonly selectedYear = signal(new Date().getFullYear());
    readonly selectedMonth = signal(new Date().getMonth() + 1);

    readonly yearOptions = Array.from({ length: 7 }, (_, i) => this.selectedYear() - 5 + i).map((value) => ({ label: `${value}`, value }));
    readonly monthOptions = MONTHS.map((label, i) => ({ label, value: i + 1 }));

    readonly cards: Block<DashboardCards> = { data: signal(null), loading: signal(false) };
    readonly monthlyEvents: Block<DashboardChart> = { data: signal(null), loading: signal(false) };
    readonly monthlyUtility: Block<DashboardChart> = { data: signal(null), loading: signal(false) };
    readonly monthlyHours: Block<DashboardChart> = { data: signal(null), loading: signal(false) };

    readonly monthLabel = computed(() => this.cards.data()?.period.monthLabel ?? '');

    /** Re-reads the theme CSS variables whenever dark mode flips, so chart text stays legible. */
    readonly chartOptions = computed(() => {
        this.layoutService.isDarkTheme();
        const style = getComputedStyle(document.documentElement);
        const textColor = style.getPropertyValue('--text-color');
        const textMutedColor = style.getPropertyValue('--text-color-secondary');
        const borderColor = style.getPropertyValue('--surface-border');

        return {
            maintainAspectRatio: false,
            aspectRatio: 0.8,
            plugins: { legend: { labels: { color: textColor } } },
            scales: {
                x: { ticks: { color: textMutedColor }, grid: { color: 'transparent', borderColor: 'transparent' } },
                y: { ticks: { color: textMutedColor }, grid: { color: borderColor, borderColor: 'transparent', drawTicks: false } }
            }
        };
    });

    constructor() {
        this.loadDashboard();
    }

    loadDashboard(): void {
        const year = this.selectedYear();
        const month = this.selectedMonth();

        this.load(this.cards, this.dashboardService.getCards(year, month));
        this.load(this.monthlyEvents, this.dashboardService.getMonthlyEvents(year, month));
        this.load(this.monthlyUtility, this.dashboardService.getMonthlyUtility(year, month));
        this.load(this.monthlyHours, this.dashboardService.getMonthlyHours(year, month), (chart) => ({ ...chart, datasets: chart.datasets.map((d) => ({ ...d, fill: false, tension: 0.4 })) }));
    }

    private load<T>(block: Block<T>, source$: Observable<T>, map: (value: T) => T = (v) => v): void {
        block.loading.set(true);
        source$
            .pipe(
                finalize(() => block.loading.set(false)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: (value) => block.data.set(map(value)),
                error: () => block.data.set(null)
            });
    }
}
