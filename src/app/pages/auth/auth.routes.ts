import { Routes } from '@angular/router';

export default [{ path: 'login', title: 'Iniciar Sesión · Festanab', loadComponent: () => import('./login').then((m) => m.Login) }] as Routes;
