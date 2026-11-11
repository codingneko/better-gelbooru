import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Gelbooru, GelbooruPost } from '../../services/gelbooru';

interface ImagePopupData {
  post: GelbooruPost;
}

@Component({
  imports: [MatButtonModule, MatDialogModule],
  selector: 'app-image-popup',
  styleUrl: './image-popup.scss',
  templateUrl: './image-popup.html',
})
export class ImagePopup {
  readonly data = inject<ImagePopupData>(MAT_DIALOG_DATA);
  readonly brokenMedia = signal(false);
  private readonly imageUrlIndex = signal(0);
  private readonly dialogRef = inject(MatDialogRef<ImagePopup>);
  private readonly gelbooru = inject(Gelbooru);
  private readonly router = inject(Router);

  isVideo(): boolean {
    const post = this.data.post;
    const extension =
      post.file_ext ??
      (post.file_url
        ? new URL(post.file_url, 'https://gelbooru.com').pathname.split('.').pop()
        : '');
    return ['mp4', 'webm', 'm4v', 'mov'].includes(extension?.toLowerCase() ?? '');
  }

  mediaUrl(): string | undefined {
    const post = this.data.post;
    const sources = this.isVideo()
      ? [post.file_url]
      : [post.sample_url, post.file_url, post.preview_url];
    const urls = [...new Set(sources.filter(isUrl).map((url) => this.gelbooru.getImageUrl(url)))];
    return urls[this.imageUrlIndex()];
  }

  onMediaError(): void {
    this.imageUrlIndex.update((index) => index + 1);
    if (!this.mediaUrl()) {
      this.brokenMedia.set(true);
    }
  }

  openFullImage(): void {
    this.dialogRef.close();
    this.router.navigate(['/image', this.data.post.id]);
  }
}

function isUrl(value: string | undefined): value is string {
  return typeof value === 'string' && value.length > 0;
}
