import { EventStatus } from './event-status';

export interface Event {
    _id?: string;
    customerId?: string;
    owner?: string;
    nit?: string;
    description?: string;
    location?: string;
    date?: Date;
    time?: Date;
    status: EventStatus;
}
