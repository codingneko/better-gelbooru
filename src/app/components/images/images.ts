import { Component, ElementRef, OnDestroy, ViewChild, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { GelbooruMedia } from '../../directives/gelbooru-media';
import { ImagePopup } from '../image-popup/image-popup';
import { Gelbooru, GelbooruPost } from '../../services/gelbooru';

@Component({
  imports: [GelbooruMedia],
  selector: 'app-images',
  styleUrl: './images.scss',
  templateUrl: './images.html',
})
export class Images implements OnDestroy {
  readonly brokenImageIds = signal(new Set<string | number>());
  private readonly imageUrlIndices = signal(new Map<string | number, number>());
  private intersectionObserver?: IntersectionObserver;

  constructor(
    readonly gelbooru: Gelbooru,
    private readonly dialog: MatDialog,
  ) {}

  @ViewChild('loadMoreTrigger')
  set loadMoreTrigger(element: ElementRef<HTMLElement> | undefined) {
    this.intersectionObserver?.disconnect();
    if (!element || typeof IntersectionObserver === 'undefined') {
      return;
    }

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.gelbooru.loadMorePosts();
        }
      },
      { rootMargin: '500px' },
    );
    this.intersectionObserver.observe(element.nativeElement);
  }

  ngOnDestroy(): void {
    this.intersectionObserver?.disconnect();
  }

  imageCandidates(post: GelbooruPost): string[] {
    return [
      ...new Set(
        [post.preview_url, post.sample_url, post.file_url]
          .filter(isUrl)
          .map((url) => this.gelbooru.getImageUrl(url)),
      ),
    ];
  }

  imageUrl(post: GelbooruPost): string | undefined {
    return this.imageCandidates(post)[this.imageUrlIndices().get(post.id) ?? 0];
  }

  candidateUrl(post: GelbooruPost): string {
    return (
      [...new Set([post.preview_url, post.sample_url, post.file_url].filter(isUrl))].at(
        this.imageUrlIndices().get(post.id) ?? 0,
      ) ?? ''
    );
  }

  hasTag(post: GelbooruPost, tag: string): boolean {
    return post.tags?.split(/\s+/).includes(tag) ?? false;
  }

  onImageError(post: GelbooruPost): void {
    const nextIndex = (this.imageUrlIndices().get(post.id) ?? 0) + 1;
    if (nextIndex < this.imageCandidates(post).length) {
      this.imageUrlIndices.update((indices) => new Map(indices).set(post.id, nextIndex));
      return;
    }

    this.brokenImageIds.update((ids) => new Set(ids).add(post.id));
  }

  loadMore(): void {
    this.gelbooru.loadMorePosts();
  }

  openImage(post: GelbooruPost): void {
    const posts = this.gelbooru.postResults() ?? [post];
    this.dialog.open(ImagePopup, {
      data: { posts, index: posts.findIndex((result) => result.id === post.id) },
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
      maxHeight: '100dvh',
      panelClass: 'image-preview-dialog',
    });
  }
}

function isUrl(value: string | undefined): value is string {
  return typeof value === 'string' && value.length > 0;
}
