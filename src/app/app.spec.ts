import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the navbar search and API credentials button', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('Gelbooru');
    expect(compiled.querySelector('app-search.navbar-search')).toBeTruthy();
    const credentialsButton = compiled.querySelector('a[routerLink="/login"]');
    expect(credentialsButton?.textContent).toContain('API credentials');
    expect(credentialsButton?.querySelector('.credential-check')).toBeNull();
    expect(compiled.querySelector('button:not(.search-button)')).toBeNull();
  });

  it('shows a checkmark on the credentials button when credentials are saved', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    await fixture.whenStable();
    app.gelbooru.activateCredentials({ userId: '42', apiKey: 'secret' });
    fixture.detectChanges();

    const credentialsButton = fixture.nativeElement.querySelector(
      'a[routerLink="/login"]',
    ) as HTMLAnchorElement;
    expect(credentialsButton.querySelector('.credential-check')?.textContent).toContain('✓');
    expect(credentialsButton.getAttribute('aria-label')).toBe('API credentials added');
  });
});
