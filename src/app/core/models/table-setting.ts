/** How a cell value is rendered. `text` is the default. */
export type TableFormat = 'text' | 'cop' | 'date' | 'shortDate' | 'time' | 'decimal';

/** Non-text cells: a disabled checkbox or a PrimeNG tag driven by `TableSettings.tag`. */
export type TableColumnType = 'boolean' | 'tag';

export type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

export interface TableColumn<T> {
    /** Property of the row used as the sort/filter key and, unless `value` is given, as the cell value. */
    field: keyof T & string;
    title: string;
    /** CSS min-width of the column, e.g. `'12rem'`. */
    width?: string;
    format?: TableFormat;
    type?: TableColumnType;
    /** Defaults to `true`. */
    sortable?: boolean;
    /** Derived cell value; use it for computed columns instead of mutating the rows. */
    value?: (row: T) => unknown;
}

export interface TableActionContext {
    /** The `parentId` input of the table that fired the action (the section id in the quote screen). */
    parentId?: string;
}

export interface TableAction<T> {
    id: string;
    icon: string;
    action: (row: T, context: TableActionContext) => void;
    tooltip?: string;
    severity?: 'primary' | 'secondary' | 'success' | 'info' | 'warn' | 'help' | 'danger' | 'contrast';
    /** Hide the button for this row. */
    hide?: (row: T) => boolean;
}

export interface TableTag<T> {
    severity: (row: T) => TagSeverity;
    label: (row: T) => string;
}

export interface TableSettings<T> {
    columns: TableColumn<T>[];
    /** Fields searched by the caption search box; no box is rendered when empty. */
    globalFilters?: (keyof T & string)[];
    actions?: TableAction<T>[];
    /** Severity/label for columns with `type: 'tag'`. */
    tag?: TableTag<T>;
    /** Noun in the paginator report ("… de 12 productos"). Defaults to `registros`. */
    recordLabel?: string;
    /** Defaults to `true`. */
    paginator?: boolean;
    /** Table min-width. Defaults to `'75rem'`. */
    minWidth?: string;
    emptyMessage?: string;
}

/** Footer values keyed by column field; each one is rendered with its column's format. */
export type TableFooter<T> = Partial<Record<keyof T & string, number | string>>;

/** Sums numeric fields across rows, for footers. */
export function sumColumns<T>(rows: readonly T[], fields: readonly (keyof T & string)[]): TableFooter<T> {
    const footer: Record<string, number> = {};
    for (const field of fields) {
        footer[field] = rows.reduce<number>((acc, row) => acc + (Number(row[field]) || 0), 0);
    }
    return footer as TableFooter<T>;
}
