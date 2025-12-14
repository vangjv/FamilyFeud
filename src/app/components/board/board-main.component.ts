import { Component } from '@angular/core';

@Component({
  selector: 'app-board-main',
  standalone: true,
  imports: [],
  template: `
    <div class="board-main">
      <h1>Game Board</h1>
      <p>Game board display will appear here</p>
    </div>
  `,
  styles: [`
    .board-main {
      padding: 20px;
      background-color: #000;
      color: #fff;
      min-height: 100vh;
    }
  `]
})
export class BoardMainComponent {}
