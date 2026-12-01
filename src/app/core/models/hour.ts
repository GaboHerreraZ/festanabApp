export interface IHour {
    _id: string;
    eventId: string;
    employee: string;
    cc: string;
    date: Date;
    startTime: Date;
    endTime?: Date;
    hourPrice: number; // Valor Hora
    hrsOrd: number; // Horas ordinarias
    valHrsOrd: number; // Valor horas ordinarias
    hrsExtDia: number; // Horas extras diurnas
    valExtDia: number; // Valor horas extras diurnas
    hrsNoc: number; // Horas nocturnas ordinarias
    valHrsNoc: number; // Valor hora nocturna ordinaria
    hrsExtNoc: number; // Horas extras nocturnas ordinarias
    valExtNoc: number; // Valor horas extras nocturnas ordinarias
    hrsDomDia: number; // Horas diurnas dominicales
    valDomDia: number; // Valor horas diurnas dominicales
    hrsExtDomDia: number; // Horas extra diurnas dominicales
    valExtDomDia: number; // Valor horas extra diurnas dominicales
    hrsDomNoc: number; // Horas nocturnas dominicales
    valDomNoc: number; // Valor horas nocturnas dominicales
    hrsExtDomNoc: number; // Horas extras nocturnas dominicales
    valExtDomNoc: number; // Valor horas extras nocturnas dominicales
    // El auxilio de transporte se paga una vez por empleado por día, así que ya no
    // se calcula por registro: queda en 0 en los nuevos y conserva su valor en los
    // anteriores al cambio. Lo que se paga sale en la liquidación, por empleado.
    auxiliaryTrasport: number;
    total: number; // Total de horas trabajadas, sin auxilio

    employeeId: string; // ID del empleado
    approved?: boolean;
    approvedAt?: string | Date | null;
    observations?: string;
}

export interface IEmployeeHours {
    _id: string;
    employeeId: string;
    employee: string;
    cc: string;
    horas: IHour[];
}

export interface IEmployeeEventHour {
    _id?: string;
    startTime: string | Date;
    endTime: string | Date;
    approved: boolean;
    approvedAt?: string | Date | null;
    observations?: string;
}

export interface IEmployeeEvent {
    eventId: string;
    employeeId: string;
    employee: string;
    cc: string;
    owner: string;
    description: string;
    location: string;
    date: string | Date;
    status: string;
    hourPrice?: number;
    hours: IEmployeeEventHour[];
}
