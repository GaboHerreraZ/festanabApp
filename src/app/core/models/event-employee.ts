/** Row of `GET event/get-event-employees/:eventId` (populated assignment). */
export interface IEventEmployeeAssignment {
    _id: string;
    eventId: string;
    employeeId: { _id: string; name: string; cc: string } | null;
    assignedAt: string;
}

/** Flattened shape the staff table renders. */
export interface IEventEmployee {
    _id: string;
    eventId: string;
    employeeId?: string;
    employee?: string;
    cc?: string;
    assignedAt: string;
}
