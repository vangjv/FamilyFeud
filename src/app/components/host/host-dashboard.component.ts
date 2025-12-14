import { Component } from '@angular/core';

@Component({
  selector: 'app-host-dashboard',
  standalone: true,
  imports: [],
  template: `
    <div class="host-dashboard">
      <h1>Host Dashboard</h1>
      <p>Host controls will appear here</p>
    </div>
  `,
  styles: [`
    .host-dashboard {
      padding: 20px;
    }
  `]
})
export class HostDashboardComponent {}
