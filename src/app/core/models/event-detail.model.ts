import { TableFooter } from './table-setting';

export interface EventDetail {
    _id: string;
    eventId: string;
    section: Section[];
}

export interface Section {
    _id: string;
    name: string;
    type: string;
    items: Item[];
    footer?: TableFooter<Item>;
    description: string;
}

export interface Item {
    _id: string;
    name: string;
    quantity: number;
    description: string;
    rentalPrice: number;
    costPrice: number;
    owner: 'Propio' | 'Tercero';
    done: boolean;
}
