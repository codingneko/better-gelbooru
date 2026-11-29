import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Component, DestroyRef, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterOutlet } from '@angular/router';
import { Navbar } from './components/navbar/navbar';
import { Gelbooru } from './services/gelbooru';

@Component({
  imports: [Navbar, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly gelbooru = inject(Gelbooru);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  constructor() {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    void CapacitorApp.addListener('backButton', () => this.handleBackButton())
      .then((listener) =>
        this.destroyRef.onDestroy(() =>
          listener.remove().catch((error: unknown) => {
            console.error('Unable to remove the Android back-button handler.', error);
          }),
        ),
      )
      .catch((error: unknown) => {
        console.error('Unable to register the Android back-button handler.', error);
      });
  }

  handleBackButton(): void {
    const activeDialog = this.dialog.openDialogs.at(-1);
    if (activeDialog) {
      activeDialog.close();
      return;
    }

    if (this.router.url.split(/[?#]/, 1)[0] !== '/') {
      void this.router.navigateByUrl('/').catch((error: unknown) => {
        console.error('Unable to return to the homepage.', error);
      });
      return;
    }

    void CapacitorApp.exitApp().catch((error: unknown) => {
      console.error('Unable to exit the Android app.', error);
    });
  }
}
