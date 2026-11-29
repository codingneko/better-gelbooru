import {
  Directive,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { Gelbooru } from '../services/gelbooru';

type MediaElement = HTMLImageElement | HTMLVideoElement;

@Directive({
  selector: '[gelbooruMedia]',
  standalone: true,
})
export class GelbooruMedia implements OnChanges, OnDestroy {
  @Input({ required: true }) gelbooruMedia = '';
  @Output() readonly gelbooruMediaError = new EventEmitter<void>();

  private readonly element: MediaElement;
  private loadSubscription?: Subscription;
  private objectUrl?: string;

  constructor(
    elementRef: ElementRef<MediaElement>,
    private readonly gelbooru: Gelbooru,
  ) {
    this.element = elementRef.nativeElement;
  }

  ngOnChanges(): void {
    this.loadSubscription?.unsubscribe();
    this.revokeObjectUrl();
    if (!this.gelbooruMedia) {
      return;
    }

    if (this.element instanceof HTMLVideoElement) {
      this.loadSubscription = this.gelbooru.loadVideo(this.gelbooruMedia).subscribe({
        next: (url) => {
          if (url.startsWith('blob:')) {
            this.objectUrl = url;
          }
          this.element.src = url;
        },
        error: () => this.gelbooruMediaError.emit(),
      });
      return;
    }

    this.loadSubscription = this.gelbooru.loadImage(this.gelbooruMedia).subscribe({
      next: (url) => {
        this.element.src = url;
      },
      error: () => this.gelbooruMediaError.emit(),
    });
  }

  ngOnDestroy(): void {
    this.loadSubscription?.unsubscribe();
    this.revokeObjectUrl();
  }

  private revokeObjectUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = undefined;
    }
  }
}
