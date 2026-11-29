import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Gelbooru, GelbooruDisplaySettings } from '../../services/gelbooru';

@Component({
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
  ],
  selector: 'app-login',
  styleUrl: './login.scss',
  templateUrl: './login.html',
})
export class Login {
  readonly gelbooru = inject(Gelbooru);
  readonly dialogRef = inject(MatDialogRef<Login>, { optional: true });

  readonly credentialsForm = new FormGroup({
    userId: new FormControl(this.gelbooru.credentials()?.userId ?? '', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    apiKey: new FormControl(this.gelbooru.credentials()?.apiKey ?? '', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });
  readonly settingsForm = new FormGroup({
    desktopImagesPerRow: new FormControl(this.gelbooru.displaySettings().desktopImagesPerRow, {
      nonNullable: true,
      validators: [Validators.min(2), Validators.max(8)],
    }),
    mobileImagesPerRow: new FormControl(this.gelbooru.displaySettings().mobileImagesPerRow, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(4)],
    }),
  });
  readonly desktopImageOptions = [2, 3, 4, 5, 6, 7, 8];
  readonly mobileImageOptions = [1, 2, 3, 4];

  saved = false;
  settingsSaved = false;
  saving = false;
  savingSettings = false;
  clearing = false;
  formError = '';

  async saveCredentials(): Promise<void> {
    if (this.credentialsForm.invalid) {
      this.credentialsForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.formError = '';
    try {
      await this.gelbooru.persistCredentials(this.credentialsForm.getRawValue());
      this.saved = true;
    } catch {
      this.formError = 'Unable to save credentials in this browser. Check IndexedDB availability.';
    } finally {
      this.saving = false;
    }
  }

  async saveDisplaySettings(): Promise<void> {
    if (this.settingsForm.invalid) {
      this.settingsForm.markAllAsTouched();
      return;
    }

    this.savingSettings = true;
    this.formError = '';
    try {
      const settings: GelbooruDisplaySettings = this.settingsForm.getRawValue();
      await this.gelbooru.persistDisplaySettings(settings);
      this.settingsForm.markAsPristine();
      this.settingsSaved = true;
    } catch {
      this.formError = 'Unable to save image layout settings in this browser.';
    } finally {
      this.savingSettings = false;
    }
  }

  async clearCredentials(): Promise<void> {
    this.clearing = true;
    this.formError = '';
    try {
      await this.gelbooru.clearCredentials();
      this.credentialsForm.reset({ userId: '', apiKey: '' });
      this.saved = false;
    } catch {
      this.formError = 'Unable to clear saved credentials from this browser.';
    } finally {
      this.clearing = false;
    }
  }
}
