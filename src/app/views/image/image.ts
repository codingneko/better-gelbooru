import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { GelbooruMedia } from '../../directives/gelbooru-media';
import { catchError, distinctUntilChanged, finalize, map, of, switchMap, tap } from 'rxjs';
import { Gelbooru, GelbooruPost } from '../../services/gelbooru';

@Component({
  imports: [DatePipe, GelbooruMedia, MatButtonModule, RouterLink],
  selector: 'app-image',
  styleUrl: './image.scss',
  templateUrl: './image.html',
})
export class Image {
  readonly post = signal<GelbooruPost | null>(null);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly mediaError = signal('');

  private readonly route = inject(ActivatedRoute);
  private readonly gelbooru = inject(Gelbooru);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        switchMap((id) => {
          this.post.set(null);
          this.error.set('');
          this.isLoading.set(true);

          if (!id || !/^\d+$/.test(id)) {
            this.error.set('This post ID is invalid.');
            this.isLoading.set(false);
            return of(null);
          }

          return this.gelbooru.getPostById(id).pipe(
            tap((post) => {
              if (!post) {
                this.error.set('Post not found.');
              }
            }),
            catchError(() => {
              this.error.set('Unable to load this post right now.');
              return of(null);
            }),
            finalize(() => this.isLoading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((post) => this.post.set(post));
  }

  isVideo(post: GelbooruPost): boolean {
    const extension =
      post.file_ext ??
      (post.file_url
        ? new URL(post.file_url, 'https://gelbooru.com').pathname.split('.').pop()
        : '');
    return ['mp4', 'webm', 'm4v', 'mov'].includes(extension?.toLowerCase() ?? '');
  }

  mediaUrl(post: GelbooruPost): string | undefined {
    const source = this.isVideo(post)
      ? post.file_url
      : post.file_url || post.sample_url || post.preview_url;
    return source ? this.gelbooru.getImageUrl(source) : undefined;
  }

  onMediaError(post: GelbooruPost): void {
    this.mediaError.set(
      this.isVideo(post) ? 'Unable to load this video.' : 'Unable to load this image.',
    );
  }

  tags(post: GelbooruPost): string[] {
    return post.tags?.split(/\s+/).filter(Boolean) ?? [];
  }

  addTagToSearch(tag: string): void {
    this.gelbooru.addTagToSearch(tag);
  }

  postedDate(value: string): Date | null {
    const gelbooruDate =
      /^(?:\w{3}\s+)?([A-Za-z]{3})\s+(\d{1,2})\s+(\d{2}:\d{2}:\d{2})\s+([+-]\d{2})(\d{2})\s+(\d{4})$/.exec(
        value,
      );
    if (gelbooruDate) {
      const [, month, day, time, offsetHours, offsetMinutes, year] = gelbooruDate;
      const monthNumber = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ].indexOf(month);
      if (monthNumber < 0) {
        return null;
      }

      const date = new Date(
        `${year}-${String(monthNumber + 1).padStart(2, '0')}-${day.padStart(2, '0')}T${time}${offsetHours}:${offsetMinutes}`,
      );
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
