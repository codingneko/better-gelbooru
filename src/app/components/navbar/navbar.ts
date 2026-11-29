import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Login } from '../../views/login/login';
import { Search } from '../search/search';
import { Gelbooru } from '../../services/gelbooru';

@Component({
  imports: [MatButtonModule, MatDialogModule, MatToolbarModule, Search],
  selector: 'app-navbar',
  styleUrl: './navbar.scss',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly gelbooru = inject(Gelbooru);
  private readonly dialog = inject(MatDialog);

  get hasCredentials(): boolean {
    return this.gelbooru.credentials() !== null;
  }

  openSettings(): void {
    this.dialog.open(Login, {
      width: 'min(96vw, 36rem)',
      maxWidth: '96vw',
      maxHeight: '90vh',
      autoFocus: false,
    });
  }
}
