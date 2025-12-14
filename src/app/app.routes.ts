import { Routes } from '@angular/router';
import { HostDashboardComponent } from './components/host/host-dashboard.component';
import { BoardMainComponent } from './components/board/board-main.component';

export const routes: Routes = [
  { path: '', redirectTo: '/host', pathMatch: 'full' },
  { path: 'host', component: HostDashboardComponent },
  { path: 'board', component: BoardMainComponent },
  { path: '**', redirectTo: '/host' }
];
