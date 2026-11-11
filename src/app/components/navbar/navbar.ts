import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Search } from '../search/search';
import { Gelbooru } from '../../services/gelbooru';

@Component({
  imports: [MatButtonModule, MatToolbarModule, RouterLink, Search],
  selector: 'app-navbar',
  styleUrl: './navbar.scss',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly gelbooru = inject(Gelbooru);

  get hasCredentials(): boolean {
    return this.gelbooru.credentials() !== null;
  }
}
