import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import { Gelbooru } from './gelbooru';

describe('Gelbooru', () => {
  let service: Gelbooru;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Gelbooru);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
    vi.restoreAllMocks();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('requests tag suggestions using the tag API', () => {
    service.getTagSuggestions('cat').subscribe((tags) => {
      expect(tags).toEqual([{ name: 'cat', count: 100 }]);
    });

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('s') === 'tag' &&
        req.params.get('name_pattern') === 'cat%' &&
        req.params.get('json') === '1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ tag: [{ name: 'cat', count: 100 }] });
  });

  it('searches posts with the supplied tags', () => {
    service.searchPosts('blue_hair cat').subscribe((posts) => {
      expect(posts).toEqual([{ id: 123, tags: 'blue_hair cat' }]);
    });

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('s') === 'post' &&
        req.params.get('tags') === 'blue_hair cat' &&
        req.params.get('json') === '1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ post: [{ id: 123, tags: 'blue_hair cat' }] });
  });

  it('loads one post by ID with its detailed metadata', () => {
    service.getPostById(123).subscribe((post) => {
      expect(post).toEqual({
        id: 123,
        file_url: 'https://img3.gelbooru.com/images/full.jpg',
        tags: 'cat animated',
        rating: 's',
        width: 1920,
        height: 1080,
      });
    });

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('s') === 'post' &&
        req.params.get('id') === '123' &&
        req.params.get('json') === '1',
    );
    request.flush({
      post: [
        {
          id: 123,
          file_url: 'https://img3.gelbooru.com/images/full.jpg',
          tags: 'cat animated',
          rating: 's',
          width: 1920,
          height: 1080,
        },
      ],
    });
  });

  it('requests 20 posts per page by default', () => {
    service.searchPosts('cat').subscribe();

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('limit') === '20' &&
        req.params.get('pid') === '0',
    );
    request.flush({ post: [] });
  });

  it('adds saved credentials to authenticated API requests', () => {
    service.activateCredentials({ userId: ' 42 ', apiKey: ' secret ' });
    service.searchPosts('cat').subscribe();

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('user_id') === '42' &&
        req.params.get('api_key') === 'secret',
    );
    request.flush({ post: [] });
  });

  it('uses the native Gelbooru endpoint and direct image URLs', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    service.searchPosts('cat').subscribe();

    const request = httpTestingController.expectOne(
      (req) => req.url === 'https://gelbooru.com/index.php' && req.params.get('tags') === 'cat',
    );
    request.flush({ post: [] });
    expect(service.getImageUrl('https://img3.gelbooru.com/images/test.jpg')).toBe(
      'https://img3.gelbooru.com/images/test.jpg',
    );
  });
});
