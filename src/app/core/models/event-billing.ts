import { IPaymentReceipt } from './payment-receipt';

/** Mirrors `IHourRecord` in festanabApi `event-billing.model.ts`. Dates travel as ISO strings. */
export interface IBillingHourRecord {
    _id: string;
    date: string;
    startTime: string;
    endTime: string;
    hourPrice: number;
    hrsOrd: number;
    valHrsOrd: number;
    hrsExtDia: number;
    valExtDia: number;
    hrsNoc: number;
    valHrsNoc: number;
    hrsExtNoc: number;
    valExtNoc: number;
    hrsDomDia: number;
    valDomDia: number;
    hrsExtDomDia: number;
    valExtDomDia: number;
    hrsDomNoc: number;
    valDomNoc: number;
    hrsExtDomNoc: number;
    valExtDomNoc: number;
    auxiliaryTrasport: number;
    total: number;
}

/** Mirrors `IServiceRecord` in the API. */
export interface IBillingServiceRecord {
    _id: string;
    date: string;
    total: number;
    servicePrice: number;
    observations: string;
    quantity: number;
    service: string;
    serviceId: string;
    employee: string;
    employeeId: string;
    cc: string;
}

/** One employee's settlement inside an event (API `IEmployee`), plus the joined receipt. */
export interface IEmployeeBilling {
    _id: string;
    employeeId: string;
    employee: string;
    cc: string;
    totalGeneral: number;
    grandTotal: number;
    totalServices: number;
    totalHours: number;
    /** Bogotá days this event pays the transport allowance for. */
    transportDays: number;
    /** transportDays * the allowance, already included in grandTotal. */
    transportAllowance: number;
    /** Days already carrying the allowance inside a record's total, not paid twice. */
    legacyTransportDays: number;
    services: IBillingServiceRecord[];
    hours: IBillingHourRecord[];
    paymentReceipt?: IPaymentReceipt | null;
}

/** Payload of `GET event/get-event-billing/:eventId`. */
export interface IEventBilling {
    _id: string;
    event: {
        _id: string;
        customerId: string;
        owner: string;
        description: string;
        nit: string;
        location: string;
        date: string;
        time: string;
        status: string;
        billing: IEmployeeBilling[];
    };
}
