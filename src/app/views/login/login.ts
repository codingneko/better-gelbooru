import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Gelbooru } from '../../services/gelbooru';

@Component({
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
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

  saved = false;
  saving = false;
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
      this.dialogRef?.close();
    } catch {
      this.formError = 'Unable to save credentials in this browser. Check IndexedDB availability.';
    } finally {
      this.saving = false;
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
