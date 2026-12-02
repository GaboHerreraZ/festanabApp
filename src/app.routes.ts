import { Routes } from '@angular/router';
import { AuthGuard } from './app/core/guard/auth.guard';

/**
 * Two shells: the authenticated area under `AppLayout` (guarded once, here) and the public pages
 * handed to customers and employees by link. Every screen is lazy so the login shell stays small.
 * `PublicLinkService` builds the customer-quotation / employee-billing / employee-hours-record URLs:
 * keep them in sync. `employee-hours-record` is reached from the topbar (`AppPublicLinks`); the two
 * that carry ids are handed out by the event-detail tabs.
 */
export const appRoutes: Routes = [
    {
        path: '',
        loadComponent: () => import('./app/layout/component/app.layout').then((m) => m.AppLayout),
        canActivate: [AuthGuard],
        children: [
            { path: '', title: 'Dashboard · Festanab', loadComponent: () => import('./app/pages/dashboard/dashboard').then((m) => m.Dashboard) },
            { path: 'pages', loadChildren: () => import('./app/pages/pages.routes') },
            {
                path: 'debug',
                title: 'Debug · Festanab',
                loadComponent: () => import('./app/pages/debug/debug').then((m) => m.Debug),
                children: [
                    { path: '', redirectTo: 'hours-calculator', pathMatch: 'full' },
                    { path: 'hours-calculator', loadComponent: () => import('./app/pages/debug/hours-calculator/hours-calculator').then((m) => m.HoursCalculator) }
                ]
            }
        ]
    },
    { path: 'customer-quotation/:id', title: 'Cotización · Festanab', loadComponent: () => import('./app/pages/customer-quotation/customer-quotation').then((m) => m.CustomerQuotation) },
    { path: 'employee-hours-record', title: 'Registro de Horas · Festanab', loadComponent: () => import('./app/pages/employee-hours-record/employee-hours-record').then((m) => m.EmployeeHoursRecord) },
    { path: 'employee-billing/:eventId/:employeeId', title: 'Comprobante de Pago · Festanab', loadComponent: () => import('./app/pages/employee-billing/employee-billing').then((m) => m.EmployeeBilling) },
    { path: 'auth', loadChildren: () => import('./app/pages/auth/auth.routes') },
    { path: 'notfound', title: 'No encontrado · Festanab', loadComponent: () => import('./app/pages/notfound/notfound').then((m) => m.Notfound) },
    { path: '**', redirectTo: '/notfound' }
];
