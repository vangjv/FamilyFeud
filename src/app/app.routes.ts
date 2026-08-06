import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: '/host', pathMatch: 'full' },
  {
    path: 'host',
    loadComponent: () =>
      import('./components/host/host-dashboard.component').then(
        ({ HostDashboardComponent }) => HostDashboardComponent
      ),
  },
  {
    path: 'board',
    loadComponent: () =>
      import('./components/board/board-main.component').then(
        ({ BoardMainComponent }) => BoardMainComponent
      ),
  },
  { path: '**', redirectTo: '/host' }
];
