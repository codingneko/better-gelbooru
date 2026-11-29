import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Images } from './images';
import { ImagePopup } from '../image-popup/image-popup';

describe('Images', () => {
  let component: Images;
  let fixture: ComponentFixture<Images>;
  let openDialog: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    openDialog = vi.fn();
    await TestBed.configureTestingModule({
      imports: [Images],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: MatDialog, useValue: { open: openDialog } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Images);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders image results from the latest search', () => {
    component.gelbooru.setPostResults(
      [
        {
          id: 123,
          sample_url: 'https://example.com/sample.jpg',
          preview_url: 'https://example.com/preview.jpg',
          tags: 'cat blue_eyes animated',
        },
      ],
      'cat',
    );
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('https://example.com/preview.jpg');
    expect(image.alt).toBe('cat blue_eyes animated');
    expect(fixture.nativeElement.querySelector('.image-result.animated-post')).toBeTruthy();
    expect(
      (fixture.nativeElement.querySelector('.image-grid') as HTMLElement).style.getPropertyValue(
        '--desktop-images-per-row',
      ),
    ).toBe('5');
    expect(
      (fixture.nativeElement.querySelector('.image-grid') as HTMLElement).style.getPropertyValue(
        '--mobile-images-per-row',
      ),
    ).toBe('1');
  });

  it('opens the image popup when an image preview is clicked', () => {
    const post = {
      id: 123,
      sample_url: 'https://example.com/sample.jpg',
      preview_url: 'https://example.com/preview.jpg',
      tags: 'cat',
    };
    component.gelbooru.setPostResults([post], 'cat');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.image-result') as HTMLButtonElement).click();

    expect(openDialog).toHaveBeenCalledWith(
      ImagePopup,
      expect.objectContaining({
        data: { posts: [post], index: 0 },
        width: '100vw',
        height: '100dvh',
        maxWidth: '100vw',
        maxHeight: '100dvh',
        panelClass: 'image-preview-dialog',
      }),
    );
  });

  it('highlights video posts in light pink', () => {
    component.gelbooru.setPostResults(
      [{ id: 789, preview_url: '/video.jpg', tags: 'cat video' }],
      'cat',
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.image-result.video-post')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.image-result.animated-post')).toBeNull();
  });

  it('routes Gelbooru CDN image URLs through the development proxy', () => {
    component.gelbooru.setPostResults(
      [{ id: 456, preview_url: 'https://img7.gelbooru.com/thumbnails/test.jpg' }],
      'cat',
    );
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/gelbooru-image/img7.gelbooru.com/thumbnails/test.jpg');
  });

  it('shows an empty state when a search has no results', () => {
    component.gelbooru.setPostResults([], 'nothing');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No images found');
  });

  it('falls back to the next image URL when an image fails to load', () => {
    const post = {
      id: 123,
      preview_url: 'https://example.com/preview.jpg',
      sample_url: 'https://example.com/sample.jpg',
    };
    component.gelbooru.setPostResults([post], 'cat');
    fixture.detectChanges();

    component.onImageError(post);
    fixture.detectChanges();
    expect(
      (fixture.nativeElement.querySelector('img') as HTMLImageElement).getAttribute('src'),
    ).toBe('https://example.com/sample.jpg');

    component.onImageError(post);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Image unavailable');
  });
});
