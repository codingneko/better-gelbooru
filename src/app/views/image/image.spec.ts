import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Gelbooru } from '../../services/gelbooru';
import { Image } from './image';

describe('Image', () => {
  let fixture: ComponentFixture<Image>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Image],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '123' })) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Image);
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('loads and displays the detailed post view', () => {
    const request = httpTestingController.expectOne(
      (req) => req.url === '/gelbooru-api' && req.params.get('id') === '123',
    );
    request.flush({
      post: [
        {
          id: 123,
          file_url: 'https://img4.gelbooru.com/images/full.jpg',
          tags: 'cat animated',
          rating: 's',
          width: 1920,
          height: 1080,
          score: 42,
        },
      ],
    });
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/gelbooru-image/img4.gelbooru.com/images/full.jpg');
    expect(fixture.nativeElement.textContent).toContain('1920 × 1080');
    expect(fixture.nativeElement.textContent).toContain('animated');
  });

  it('adds a tag to the shared search query when its plus button is clicked', () => {
    const request = httpTestingController.expectOne(
      (req) => req.url === '/gelbooru-api' && req.params.get('id') === '123',
    );
    request.flush({ post: [{ id: 123, tags: 'cat animated' }] });
    fixture.detectChanges();

    const addTagButton = fixture.nativeElement.querySelector(
      'button[aria-label="Add animated to search"]',
    ) as HTMLButtonElement;
    addTagButton.click();

    expect(TestBed.inject(Gelbooru).searchQuery()).toBe('animated');
  });

  it('converts the Gelbooru posted date offset to the correct instant', () => {
    httpTestingController
      .expectOne((req) => req.url === '/gelbooru-api' && req.params.get('id') === '123')
      .flush({ post: [] });
    const component = fixture.componentInstance;

    expect(component.postedDate('Tue Nov 10 22:19:59 -0600 2026')?.toISOString()).toBe(
      '2026-11-11T04:19:59.000Z',
    );
  });

  it('shows a not-found message when the post does not exist', () => {
    const request = httpTestingController.expectOne(
      (req) => req.url === '/gelbooru-api' && req.params.get('id') === '123',
    );
    request.flush({ post: [], '@attributes': { count: '0' } });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Post not found');
  });

  it('renders video posts with a video player rather than an image', () => {
    const request = httpTestingController.expectOne(
      (req) => req.url === '/gelbooru-api' && req.params.get('id') === '123',
    );
    request.flush({
      post: [
        {
          id: 123,
          file_url: 'https://img4.gelbooru.com/images/video.webm',
          file_ext: 'webm',
          tags: 'animation video',
        },
      ],
    });
    fixture.detectChanges();

    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(video).toBeTruthy();
    expect(video.getAttribute('src')).toBe('/gelbooru-image/img4.gelbooru.com/images/video.webm');
    expect(video.controls).toBe(true);
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });
});
