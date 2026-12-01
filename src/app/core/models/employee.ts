export interface IEmployee {
    _id?: string;
    name?: string;
    /** Cédula; a string everywhere else in the app (`IHour.cc`, `IEmployeeService.cc`). */
    cc?: string;
    hourPrice?: number;
}
