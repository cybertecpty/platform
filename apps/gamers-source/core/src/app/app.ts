import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'gs-root',
  host: { class: 'fill-space block' },
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {}
