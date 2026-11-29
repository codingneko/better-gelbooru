import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { Gelbooru } from '../../services/gelbooru';
import { ImagePopup } from './image-popup';

describe('ImagePopup', () => {
  let component: ImagePopup;
  let fixture: ComponentFixture<ImagePopup>;
  let closeDialog: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    closeDialog = vi.fn();
    navigate = vi.fn();
    await TestBed.configureTestingModule({
      imports: [ImagePopup],
      providers: [
        provideHttpClient(),
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            posts: [
              {
                id: 123,
                sample_url: 'https://example.com/sample.jpg',
                preview_url: 'https://example.com/preview.jpg',
                tags: 'cat',
              },
              {
                id: 456,
                sample_url: 'https://example.com/next.jpg',
                tags: 'dog',
              },
            ],
            index: 0,
          },
        },
        { provide: MatDialogRef, useValue: { close: closeDialog } },
        { provide: Router, useValue: { navigate } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImagePopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the larger sample image in the preview', () => {
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('https://example.com/sample.jpg');
    expect(image.alt).toBe('cat');
    expect(fixture.nativeElement.querySelector('[aria-label="Loading media"]')).toBeTruthy();

    image.dispatchEvent(new Event('load'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Loading media"]')).toBeNull();
  });

  it('closes the popup and navigates to the full image view', () => {
    component.openFullImage();

    expect(closeDialog).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/image', 123]);
  });

  it('closes the preview from the header X button', () => {
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector('[aria-label="Close preview"]') as HTMLButtonElement
    ).click();

    expect(closeDialog).toHaveBeenCalled();
  });

  it('moves between results and updates the preview', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Previous image"]')).toBeNull();

    (fixture.nativeElement.querySelector('[aria-label="Next image"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.currentPost().id).toBe(456);
    expect((fixture.nativeElement.querySelector('img') as HTMLImageElement).alt).toBe('dog');
    expect(fixture.nativeElement.querySelector('[aria-label="Previous image"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[aria-label="Next image"]')).toBeNull();

    (
      fixture.nativeElement.querySelector('[aria-label="Previous image"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(component.currentPost().id).toBe(123);
    expect(component.hasPrevious()).toBe(false);
  });

  it('navigates to the next image on a left swipe and previous on a right swipe', () => {
    component.onSwipeStart(pointerEvent(200, 80));
    component.onSwipeEnd(pointerEvent(100, 84));
    expect(component.currentPost().id).toBe(456);

    component.onSwipeStart(pointerEvent(100, 80));
    component.onSwipeEnd(pointerEvent(190, 84));
    expect(component.currentPost().id).toBe(123);
  });

  it('ignores vertical, short, and non-touch pointer movement', () => {
    component.onSwipeStart(pointerEvent(200, 80));
    component.onSwipeEnd(pointerEvent(180, 150));
    expect(component.currentPost().id).toBe(123);

    component.onSwipeStart(pointerEvent(200, 80));
    component.onSwipeEnd(pointerEvent(170, 82));
    expect(component.currentPost().id).toBe(123);

    component.onSwipeStart(pointerEvent(200, 80, 'mouse'));
    component.onSwipeEnd(pointerEvent(100, 80, 'mouse'));
    expect(component.currentPost().id).toBe(123);
  });

  it('pinches to zoom, pans the enlarged image, and resets zoom on navigation', () => {
    const image = { clientWidth: 100, clientHeight: 100 } as HTMLImageElement;
    component.onImagePointerDown(pointerEvent(0, 0, 'touch', 1));
    component.onImagePointerDown(pointerEvent(100, 0, 'touch', 2));
    component.onImagePointerMove(pointerEvent(200, 0, 'touch', 2), image);

    expect(component.zoomScale()).toBe(2);
    expect(component.imageTransform()).toContain('scale(2)');

    component.onImagePointerEnd(pointerEvent(0, 0, 'touch', 1), image);
    component.onImagePointerMove(pointerEvent(240, 0, 'touch', 2), image);
    expect(component.zoomOffset().x).toBe(40);

    component.next();
    expect(component.zoomScale()).toBe(1);
    expect(component.zoomOffset()).toEqual({ x: 0, y: 0 });
  });

  it('toggles between real-size zoom and fit when the image is double-tapped', () => {
    const image = {
      clientWidth: 100,
      clientHeight: 80,
      naturalWidth: 800,
      naturalHeight: 640,
    } as HTMLImageElement;
    const tap = (timeStamp: number) => {
      component.onImagePointerDown(pointerEvent(50, 50, 'touch', 1, timeStamp));
      component.onImagePointerEnd(pointerEvent(50, 50, 'touch', 1, timeStamp), image);
    };

    tap(1000);
    tap(1200);
    expect(component.zoomScale()).toBe(8);
    expect(component.zoomOffset()).toEqual({ x: 0, y: 0 });

    tap(2000);
    tap(2200);

    expect(component.zoomScale()).toBe(1);
    expect(component.zoomOffset()).toEqual({ x: 0, y: 0 });
  });

  it('loads mobile video through the native media loader and reports video failures accurately', () => {
    component.data.posts.push({
      id: 789,
      file_url: 'https://img4.gelbooru.com/images/video.webm',
      file_ext: 'webm',
      tags: 'animation video',
    });
    const loadVideo = vi
      .spyOn(TestBed.inject(Gelbooru), 'loadVideo')
      .mockReturnValue(of('blob:gelbooru-video'));

    component.next();
    component.next();
    fixture.detectChanges();

    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(loadVideo).toHaveBeenCalledWith('https://img4.gelbooru.com/images/video.webm');
    expect(video.getAttribute('src')).toBe('blob:gelbooru-video');
    expect(video.loop).toBe(true);
    expect(fixture.nativeElement.querySelector('[aria-label="Loading media"]')).toBeTruthy();

    video.dispatchEvent(new Event('loadeddata'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-label="Loading media"]')).toBeNull();
    video.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Video unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('Image unavailable');
  });
});

function pointerEvent(
  clientX: number,
  clientY: number,
  pointerType = 'touch',
  pointerId = 1,
  timeStamp = 0,
): PointerEvent {
  return {
    clientX,
    clientY,
    pointerType,
    pointerId,
    timeStamp,
    isPrimary: pointerId === 1,
  } as PointerEvent;
}
