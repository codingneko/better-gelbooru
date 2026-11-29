import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { App as CapacitorApp } from '@capacitor/app';
import { App } from './app';
import { Login } from './views/login/login';

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn().mockResolvedValue({ remove: vi.fn() }),
    exitApp: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();
    vi.mocked(CapacitorApp.exitApp).mockClear();
    vi.mocked(CapacitorApp.addListener).mockClear();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the navbar search and settings button', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('Gelbooru');
    expect(compiled.querySelector('.brand img')?.getAttribute('src')).toBe('gelbooru-logo.svg');
    expect(compiled.querySelector('app-search.navbar-search')).toBeTruthy();
    const settingsButton = compiled.querySelector('button[aria-label="Settings"]');
    expect(settingsButton?.textContent).toContain('Settings');
    expect(settingsButton?.querySelector('.credential-check')).toBeNull();
  });

  it('shows a checkmark on the settings button when credentials are saved', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    await fixture.whenStable();
    app.gelbooru.activateCredentials({ userId: '42', apiKey: 'secret' });
    fixture.detectChanges();

    const settingsButton = fixture.nativeElement.querySelector(
      'button[aria-label="Settings"]',
    ) as HTMLAnchorElement;
    expect(settingsButton.querySelector('.credential-check')?.textContent).toContain('✓');
  });

  it('opens the settings dialog from the navbar button', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const openSpy = vi.spyOn(MatDialog.prototype, 'open');

    (
      fixture.nativeElement.querySelector('button[aria-label="Settings"]') as HTMLButtonElement
    ).click();

    expect(openSpy).toHaveBeenCalledWith(
      Login,
      expect.objectContaining({ width: 'min(96vw, 36rem)' }),
    );
  });

  it('closes the active dialog before handling route navigation', () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const dialogRef = TestBed.inject(MatDialog).open(Login);
    const close = vi.spyOn(dialogRef, 'close');
    const navigateSpy = vi.spyOn(router, 'navigateByUrl');

    fixture.componentInstance.handleBackButton();

    expect(close).toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
  });

  it('returns to the homepage when back is pressed in the full-image view', () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/image/123');
    const navigateSpy = vi.spyOn(router, 'navigateByUrl');

    fixture.componentInstance.handleBackButton();

    expect(navigateSpy).toHaveBeenCalledWith('/');
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
  });

  it('exits the app when back is pressed on the homepage', () => {
    const fixture = TestBed.createComponent(App);

    fixture.componentInstance.handleBackButton();

    expect(CapacitorApp.exitApp).toHaveBeenCalled();
  });
});
