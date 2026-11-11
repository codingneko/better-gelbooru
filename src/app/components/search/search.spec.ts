import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Gelbooru } from '../../services/gelbooru';
import { Search } from './search';

describe('Search', () => {
  let component: Search;
  let fixture: ComponentFixture<Search>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Search],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { url: '/', navigateByUrl: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Search);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  function flushInitialSearch(): void {
    httpTestingController
      .expectOne(
        (req) =>
          req.url === '/gelbooru-api' &&
          req.params.get('s') === 'post' &&
          req.params.get('pid') === '0',
      )
      .flush({ post: [] });
  }

  it('loads the latest posts without a tag when the page first loads', () => {
    expect(component).toBeTruthy();

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('s') === 'post' &&
        req.params.get('limit') === '20' &&
        req.params.get('pid') === '0' &&
        req.params.has('tags') === false,
    );
    request.flush({ post: [{ id: 1, preview_url: '/latest.jpg' }] });
    expect(TestBed.inject(Gelbooru).postResults()).toEqual([{ id: 1, preview_url: '/latest.jpg' }]);
  });

  it('updates tag suggestions as soon as the API response arrives', async () => {
    flushInitialSearch();
    component.searchControl.setValue('cat');
    await new Promise((resolve) => setTimeout(resolve, 275));

    const request = httpTestingController.expectOne(
      (req) => req.url === '/gelbooru-api' && req.params.get('s') === 'tag',
    );
    request.flush({ tag: [{ name: 'cat', count: '123' }] });

    expect(component.suggestions()).toEqual([{ name: 'cat', count: '123' }]);
    expect(component.isLoadingSuggestions()).toBe(false);
  });

  it('publishes search results for the Images component', () => {
    flushInitialSearch();
    component.searchControl.setValue('cat');
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const submitWasNotPrevented = form.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    expect(submitWasNotPrevented).toBe(false);

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('tags') === 'cat' &&
        req.params.get('limit') === '20' &&
        req.params.get('pid') === '0',
    );
    request.flush({
      post: [{ id: 123, sample_url: 'https://example.com/image.jpg', tags: 'cat' }],
    });

    expect(TestBed.inject(Gelbooru).postResults()).toEqual([
      { id: 123, sample_url: 'https://example.com/image.jpg', tags: 'cat' },
    ]);
  });

  it('updates the search field when a tag is added from another view', () => {
    flushInitialSearch();
    const gelbooru = TestBed.inject(Gelbooru);
    gelbooru.setSearchQuery('cat');
    gelbooru.addTagToSearch('animated');
    fixture.detectChanges();

    expect(component.searchControl.value).toBe('cat animated');
    expect(gelbooru.searchQuery()).toBe('cat animated');
  });

  it('loads another 20 posts when the user requests more images', () => {
    flushInitialSearch();
    component.searchControl.setValue('cat');
    component.search();
    httpTestingController
      .expectOne((req) => req.url === '/gelbooru-api' && req.params.get('pid') === '0')
      .flush({
        post: Array.from({ length: 20 }, (_, id) => ({ id: id + 1, preview_url: `/${id}.jpg` })),
      });

    TestBed.inject(Gelbooru).loadMorePosts();

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('tags') === 'cat' &&
        req.params.get('limit') === '20' &&
        req.params.get('pid') === '1',
    );
    request.flush([{ id: 21, preview_url: '/20.jpg' }]);

    expect(TestBed.inject(Gelbooru).postResults()).toHaveLength(21);
    expect(TestBed.inject(Gelbooru).hasMorePosts()).toBe(false);
  });

  it('searches without a tag when the empty search form is submitted', () => {
    flushInitialSearch();
    expect(TestBed.inject(Gelbooru).postSearchLoading()).toBe(false);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.search-button') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    button.click();

    const request = httpTestingController.expectOne(
      (req) =>
        req.url === '/gelbooru-api' &&
        req.params.get('s') === 'post' &&
        req.params.get('limit') === '20' &&
        req.params.get('pid') === '0' &&
        !req.params.has('tags'),
    );
    request.flush({ post: [{ id: 2, preview_url: '/untagged.jpg' }] });
    expect(TestBed.inject(Gelbooru).postResults()).toEqual([
      { id: 2, preview_url: '/untagged.jpg' },
    ]);
  });

  it('keeps post search status messages out of the search field', () => {
    flushInitialSearch();
    const gelbooru = TestBed.inject(Gelbooru);
    gelbooru.beginPostSearch();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Searching Gelbooru');

    gelbooru.failPostSearch('Unable to search Gelbooru right now.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Unable to search Gelbooru');
  });

  it('returns to the index when searching from an image detail route', () => {
    flushInitialSearch();
    const router = TestBed.inject(Router);
    Object.defineProperty(router, 'url', { configurable: true, value: '/image/123' });
    component.searchControl.setValue('cat');

    component.search();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    httpTestingController
      .expectOne((req) => req.url === '/gelbooru-api' && req.params.get('tags') === 'cat')
      .flush({ post: [] });
  });
});
