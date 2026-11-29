import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { GelbooruMedia } from '../../directives/gelbooru-media';
import { Gelbooru, GelbooruPost } from '../../services/gelbooru';

interface ImagePopupData {
  posts: GelbooruPost[];
  index: number;
}

@Component({
  imports: [GelbooruMedia, MatButtonModule, MatDialogModule],
  selector: 'app-image-popup',
  styleUrl: './image-popup.scss',
  templateUrl: './image-popup.html',
})
export class ImagePopup {
  readonly data = inject<ImagePopupData>(MAT_DIALOG_DATA);
  readonly brokenMedia = signal(false);
  readonly mediaLoading = signal(true);
  readonly currentIndex = signal(0);
  readonly zoomScale = signal(1);
  readonly zoomOffset = signal({ x: 0, y: 0 });
  private readonly imageUrlIndex = signal(0);
  private readonly imagePointers = new Map<number, { x: number; y: number }>();
  private readonly imagePointerStarts = new Map<number, { x: number; y: number }>();
  private pinchStart: { distance: number; scale: number } | null = null;
  private panStart: { x: number; y: number; offsetX: number; offsetY: number } | null = null;
  private multiTouchGesture = false;
  private lastImageTap: { x: number; y: number; time: number } | null = null;
  private swipeStart: { x: number; y: number } | null = null;
  private readonly dialogRef = inject(MatDialogRef<ImagePopup>);
  private readonly gelbooru = inject(Gelbooru);
  private readonly router = inject(Router);

  constructor() {
    this.currentIndex.set(this.data.index);
  }

  currentPost(): GelbooruPost {
    return this.data.posts[this.currentIndex()];
  }

  hasPrevious(): boolean {
    return this.currentIndex() > 0;
  }

  hasNext(): boolean {
    return this.currentIndex() < this.data.posts.length - 1;
  }

  previous(): void {
    if (this.hasPrevious()) {
      this.showPost(this.currentIndex() - 1);
    }
  }

  next(): void {
    if (this.hasNext()) {
      this.showPost(this.currentIndex() + 1);
    }
  }

  onSwipeStart(event: PointerEvent): void {
    if (event.pointerType === 'touch' && event.isPrimary && this.zoomScale() === 1) {
      this.swipeStart = { x: event.clientX, y: event.clientY };
    }
  }

  onSwipeEnd(event: PointerEvent): void {
    const start = this.swipeStart;
    this.swipeStart = null;
    if (!start || this.multiTouchGesture || event.pointerType !== 'touch') {
      return;
    }

    const horizontalDistance = event.clientX - start.x;
    const verticalDistance = event.clientY - start.y;
    if (
      Math.abs(horizontalDistance) < 50 ||
      Math.abs(horizontalDistance) < Math.abs(verticalDistance) * 1.25
    ) {
      return;
    }

    if (horizontalDistance < 0) {
      this.next();
    } else {
      this.previous();
    }
  }

  onSwipeCancel(): void {
    this.swipeStart = null;
  }

  imageTransform(): string {
    const offset = this.zoomOffset();
    return `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${this.zoomScale()})`;
  }

  zoomPercent(): number {
    return Math.round(this.zoomScale() * 100);
  }

  onImagePointerDown(event: PointerEvent): void {
    if (event.pointerType !== 'touch') {
      return;
    }

    this.imagePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.imagePointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.imagePointers.size >= 2) {
      this.multiTouchGesture = true;
      this.onSwipeCancel();
      const [first, second] = [...this.imagePointers.values()];
      this.pinchStart = { distance: distanceBetween(first, second), scale: this.zoomScale() };
      this.panStart = null;
    } else if (this.zoomScale() > 1) {
      const offset = this.zoomOffset();
      this.panStart = {
        x: event.clientX,
        y: event.clientY,
        offsetX: offset.x,
        offsetY: offset.y,
      };
    }
  }

  onImagePointerMove(event: PointerEvent, image: HTMLImageElement): void {
    if (!this.imagePointers.has(event.pointerId)) {
      return;
    }

    this.imagePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.imagePointers.size >= 2 && this.pinchStart) {
      const [first, second] = [...this.imagePointers.values()];
      const scale =
        this.pinchStart.scale * (distanceBetween(first, second) / this.pinchStart.distance);
      this.setZoomScale(scale, image);
      return;
    }

    if (this.zoomScale() > 1 && this.panStart) {
      this.setZoomOffset(
        this.panStart.offsetX + event.clientX - this.panStart.x,
        this.panStart.offsetY + event.clientY - this.panStart.y,
        image,
      );
    }
  }

  onImagePointerEnd(event: PointerEvent, image: HTMLImageElement): void {
    const pointerStart = this.imagePointerStarts.get(event.pointerId);
    this.imagePointerStarts.delete(event.pointerId);
    const isMultiTouchGesture = this.multiTouchGesture;
    this.imagePointers.delete(event.pointerId);
    if (this.imagePointers.size >= 2) {
      const [first, second] = [...this.imagePointers.values()];
      this.pinchStart = { distance: distanceBetween(first, second), scale: this.zoomScale() };
      return;
    }

    this.pinchStart = null;
    if (this.imagePointers.size === 1 && this.zoomScale() > 1) {
      const [pointer] = [...this.imagePointers.values()];
      const offset = this.zoomOffset();
      this.panStart = {
        x: pointer.x,
        y: pointer.y,
        offsetX: offset.x,
        offsetY: offset.y,
      };
      return;
    }

    this.panStart = null;
    this.multiTouchGesture = false;
    if (
      !isMultiTouchGesture &&
      pointerStart &&
      distanceBetween(pointerStart, { x: event.clientX, y: event.clientY }) < 24
    ) {
      this.onImageTap(event, image);
    }
    if (this.zoomScale() === 1) {
      this.zoomOffset.set({ x: 0, y: 0 });
    }
  }

  private onImageTap(event: PointerEvent, image: HTMLImageElement): void {
    const previousTap = this.lastImageTap;
    this.lastImageTap = { x: event.clientX, y: event.clientY, time: event.timeStamp };

    if (
      previousTap &&
      event.timeStamp - previousTap.time < 350 &&
      distanceBetween(previousTap, { x: event.clientX, y: event.clientY }) < 32
    ) {
      this.lastImageTap = null;
      if (this.zoomScale() > 1) {
        this.resetZoom();
      } else {
        const realSizeScale =
          image.clientWidth > 0 && image.clientHeight > 0
            ? Math.max(
                image.naturalWidth / image.clientWidth,
                image.naturalHeight / image.clientHeight,
                1,
              )
            : 1;
        this.setZoomScale(realSizeScale, image, Math.max(4, realSizeScale));
      }
    }
  }

  resetZoom(): void {
    this.zoomScale.set(1);
    this.zoomOffset.set({ x: 0, y: 0 });
  }

  isVideo(): boolean {
    const post = this.currentPost();
    const extension =
      post.file_ext ??
      (post.file_url
        ? new URL(post.file_url, 'https://gelbooru.com').pathname.split('.').pop()
        : '');
    return ['mp4', 'webm', 'm4v', 'mov'].includes(extension?.toLowerCase() ?? '');
  }

  mediaUrl(): string | undefined {
    const post = this.currentPost();
    const sources = this.isVideo()
      ? [post.file_url]
      : [post.sample_url, post.file_url, post.preview_url];
    return sources.filter(isUrl)[this.imageUrlIndex()];
  }

  onMediaError(): void {
    if (this.isVideo()) {
      this.brokenMedia.set(true);
      this.mediaLoading.set(false);
      return;
    }

    this.imageUrlIndex.update((index) => index + 1);
    if (!this.mediaUrl()) {
      this.brokenMedia.set(true);
      this.mediaLoading.set(false);
    } else {
      this.mediaLoading.set(true);
    }
  }

  onMediaLoaded(): void {
    this.mediaLoading.set(false);
  }

  openFullImage(): void {
    this.dialogRef.close();
    this.router.navigate(['/image', this.currentPost().id]);
  }

  private showPost(index: number): void {
    this.currentIndex.set(index);
    this.imageUrlIndex.set(0);
    this.brokenMedia.set(false);
    this.mediaLoading.set(true);
    this.imagePointers.clear();
    this.imagePointerStarts.clear();
    this.pinchStart = null;
    this.panStart = null;
    this.multiTouchGesture = false;
    this.lastImageTap = null;
    this.resetZoom();
  }

  private setZoomScale(scale: number, image: HTMLImageElement, maxScale = 4): void {
    const nextScale = Math.min(maxScale, Math.max(1, scale));
    this.zoomScale.set(nextScale);
    if (nextScale === 1) {
      this.zoomOffset.set({ x: 0, y: 0 });
      return;
    }

    const offset = this.zoomOffset();
    this.setZoomOffset(offset.x, offset.y, image);
  }

  private setZoomOffset(x: number, y: number, image: HTMLImageElement): void {
    const scale = this.zoomScale();
    const maxX = (image.clientWidth * (scale - 1)) / 2;
    const maxY = (image.clientHeight * (scale - 1)) / 2;
    this.zoomOffset.set({
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    });
  }
}

function distanceBetween(
  first: { x: number; y: number },
  second: { x: number; y: number },
): number {
  return Math.hypot(second.x - first.x, second.y - first.y);
}

function isUrl(value: string | undefined): value is string {
  return typeof value === 'string' && value.length > 0;
}
