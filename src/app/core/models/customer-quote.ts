import { Section } from './event-detail.model';

export interface CustomerQuote {
    _id: string;
    eventId: string;
    customerId: string;
    owner: string;
    description: string;
    nit: string;
    location: string;
    date: string; // ISO date string
    time: string | null;
    __v: number;
    createdAt: string;
    totalRentalPrice: number;
    totalCostPrice: number;
    totalBillValue: number;
    totalHourCost: number;
    utility: number;
    detail: Detail;
}

export interface Detail {
    _id: string;
    eventId: string;
    section: Section[];
    __v: number;
}
