import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Table as TablePrime, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { TableFooter, TableSettings } from '@core/models/table-setting';
import { TableFormatPipe } from './table-format.pipe';

/**
 * Declarative list table: columns, actions, optional tag/boolean cells and a footer, all described by
 * one `TableSettings<T>`. Row identity is `_id`. Emits `search` instead of filtering locally when
 * `serverSearch` is on.
 */
@Component({
    selector: 'app-table',
    templateUrl: './table.html',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [TableModule, ButtonModule, TagModule, FormsModule, IconFieldModule, InputIconModule, InputTextModule, CheckboxModule, TooltipModule, TableFormatPipe]
})
export class Table<T> {
    readonly data = input<T[]>([]);
    readonly settings = input.required<TableSettings<T>>();
    readonly title = input<string>('');
    /** Forwarded to every action callback as `context.parentId`. */
    readonly parentId = input<string>();
    readonly footer = input<TableFooter<T> | null | undefined>(null);
    readonly hideActions = input<boolean>(false);
    /** When true the search box emits `search` and leaves filtering to the parent. */
    readonly serverSearch = input<boolean>(false);

    readonly search = output<string>();

    readonly actions = computed(() => this.settings().actions ?? []);
    readonly showActions = computed(() => this.actions().length > 0 && !this.hideActions());
    readonly globalFilters = computed(() => this.settings().globalFilters ?? []);
    readonly showCaption = computed(() => !!this.title() || this.globalFilters().length > 0);
    readonly pageReport = computed(() => `Mostrando {first} hasta {last} de {totalRecords} ${this.settings().recordLabel ?? 'registros'}`);
    readonly tableStyle = computed(() => ({ 'min-width': this.settings().minWidth ?? '75rem' }));
    readonly columnCount = computed(() => this.settings().columns.length + (this.showActions() ? 1 : 0));

    onGlobalFilter(table: TablePrime, event: Event) {
        const value = (event.target as HTMLInputElement).value;

        if (this.serverSearch()) {
            this.search.emit(value);
            return;
        }

        table.filterGlobal(value, 'contains');
    }
}
