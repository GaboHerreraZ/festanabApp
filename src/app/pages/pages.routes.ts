import { Routes } from '@angular/router';

/** Authenticated screens. A new entry here also needs a sidebar item in `layout/component/app.menu.ts`. */
export default [
    { path: '', redirectTo: '/', pathMatch: 'full' },
    { path: 'inventory', title: 'Inventario · Festanab', loadComponent: () => import('./inventory/inventory').then((m) => m.Inventory) },
    { path: 'employees', title: 'Empleados · Festanab', loadComponent: () => import('./employee/employee').then((m) => m.Employee) },
    { path: 'customers', title: 'Clientes · Festanab', loadComponent: () => import('./customer/customer').then((m) => m.Customer) },
    { path: 'settings', title: 'Parametrización · Festanab', loadComponent: () => import('./settings/settings').then((m) => m.Settings) },
    { path: 'events', title: 'Eventos · Festanab', loadComponent: () => import('./events/events').then((m) => m.Events) },
    {
        path: 'event-detail/:id',
        title: 'Detalle del Evento · Festanab',
        loadComponent: () => import('./events/components/event-detail/event-detail').then((m) => m.EventDetail),
        children: [
            { path: '', redirectTo: 'quote', pathMatch: 'full' },
            { path: 'quote', loadComponent: () => import('./events/components/quote/quote').then((m) => m.Quote) },
            { path: 'bills', loadComponent: () => import('./events/components/bills/bills').then((m) => m.Bills) },
            { path: 'work-record', loadComponent: () => import('./events/components/work-record/work-record').then((m) => m.WorkRecord) },
            { path: 'customer-quote', loadComponent: () => import('./events/components/customer-quote/customer-quote').then((m) => m.CustomerQuote) }
        ]
    }
] as Routes;
