export const EVENT_STATUSES = ['inQuote', 'approved', 'pending', 'completed'] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

export type EventStatusSeverity = 'info' | 'success' | 'warn' | 'danger';

export interface EventStatusMeta {
    label: string;
    severity: EventStatusSeverity;
    /** Border colour used by the event header card. */
    border: string;
}

/** The single source for status labels, tag severities and header colours. */
export const EVENT_STATUS_META: Record<EventStatus, EventStatusMeta> = {
    inQuote: { label: 'En Cotización', severity: 'info', border: '#0ea5e9' },
    approved: { label: 'Cotización Aprobada', severity: 'success', border: '#22c55e' },
    pending: { label: 'Por Liquidar', severity: 'danger', border: '#ef4444' },
    completed: { label: 'Finalizado', severity: 'success', border: '#22c55e' }
};

/** Options for PrimeNG selects (`optionLabel="value" optionValue="key"`). */
export const EVENT_STATUS_OPTIONS: { key: EventStatus; value: string }[] = EVENT_STATUSES.map((key) => ({ key, value: EVENT_STATUS_META[key].label }));

export function isEventStatus(value: unknown): value is EventStatus {
    return typeof value === 'string' && (EVENT_STATUSES as readonly string[]).includes(value);
}

/** Unknown or missing statuses fall back to `inQuote`, as the API does for legacy events. */
export function eventStatusMeta(status: string | null | undefined): EventStatusMeta {
    return isEventStatus(status) ? EVENT_STATUS_META[status] : EVENT_STATUS_META.inQuote;
}

export function eventStatusLabel(status: string | null | undefined): string {
    return eventStatusMeta(status).label;
}

export function eventStatusSeverity(status: string | null | undefined): EventStatusSeverity {
    return eventStatusMeta(status).severity;
}
