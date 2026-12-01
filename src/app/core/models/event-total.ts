import { EventStatus } from './event-status';

export interface IEventTotal {
    _id: string;
    customerId?: string;
    owner: string;
    description: string;
    nit?: string;
    location?: string;
    date: Date;
    time: Date;
    status: EventStatus;
    totalRentalPrice: number;
    totalCostPrice: number;
    totalBillValue: number;
    totalHourCost: number;
    name?: string;
    phoneNumber?: number;
}

export type EventTotal = IEventTotal;
