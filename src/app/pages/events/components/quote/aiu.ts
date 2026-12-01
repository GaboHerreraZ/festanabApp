import { Item } from '@core/models/event-detail.model';

/**
 * AIU (Administración, Imprevistos, Utilidad) section: the admin lines are a fixed percentage of the
 * utility the user types. Item names are the business keys the API stores.
 */
export const AIU_UTILITY_ITEM = 'Utilidad';

export const AIU_RATES: Readonly<Record<string, number>> = {
    Administración: 0.1,
    Imprevistos: 0.1,
    Gestión: 0.15,
    Contabilidad: 0.07
};

/** Returns the section items with every rate-based line recomputed from `utilityValue`. */
export function applyAiuRates(items: readonly Item[], utilityValue: number): Item[] {
    return items.map((item) => {
        const rate = AIU_RATES[item.name];
        return rate === undefined ? item : { ...item, rentalPrice: utilityValue * rate };
    });
}
