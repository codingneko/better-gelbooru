import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Gelbooru } from '../../services/gelbooru';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let gelbooru: Gelbooru;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    gelbooru = TestBed.inject(Gelbooru);
    fixture.detectChanges();
  });

  it('persists valid API credentials', async () => {
    const persistSpy = vi.spyOn(gelbooru, 'persistCredentials').mockResolvedValue();
    component.credentialsForm.setValue({ userId: '42', apiKey: 'secret-key' });

    await component.saveCredentials();

    expect(persistSpy).toHaveBeenCalledWith({ userId: '42', apiKey: 'secret-key' });
    expect(component.saved).toBe(true);
  });

  it('places credential actions directly after the credential form and before layout settings', () => {
    const credentialsForm = fixture.nativeElement.querySelector('#credentials-form');
    const settingsForm = fixture.nativeElement.querySelector('#display-settings-form');
    const actions = credentialsForm?.nextElementSibling as HTMLElement;

    expect(actions.classList.contains('credential-actions')).toBe(true);
    expect(actions.querySelector('button[form="credentials-form"]')?.textContent).toContain(
      'Save credentials',
    );
    expect(actions.compareDocumentPosition(settingsForm) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('does not save incomplete credentials', () => {
    const persistSpy = vi.spyOn(gelbooru, 'persistCredentials');
    component.credentialsForm.setValue({ userId: '42', apiKey: '' });

    component.saveCredentials();

    expect(persistSpy).not.toHaveBeenCalled();
    expect(component.credentialsForm.controls.apiKey.touched).toBe(true);
  });

  it('shows an error when persistence fails', async () => {
    vi.spyOn(gelbooru, 'persistCredentials').mockRejectedValue(new Error('Storage unavailable'));
    component.credentialsForm.setValue({ userId: '42', apiKey: 'secret-key' });

    await component.saveCredentials();

    expect(component.formError).toContain('Unable to save credentials');
    expect(component.saved).toBe(false);
  });

  it('saves separate desktop and mobile image counts', async () => {
    const persistSpy = vi.spyOn(gelbooru, 'persistDisplaySettings').mockResolvedValue();
    component.settingsForm.setValue({ desktopImagesPerRow: 8, mobileImagesPerRow: 1 });

    await component.saveDisplaySettings();

    expect(persistSpy).toHaveBeenCalledWith({
      desktopImagesPerRow: 8,
      mobileImagesPerRow: 1,
    });
    expect(component.settingsSaved).toBe(true);
    expect(component.settingsForm.pristine).toBe(true);
  });

  it('rejects image counts outside their respective ranges', async () => {
    const persistSpy = vi.spyOn(gelbooru, 'persistDisplaySettings');
    component.settingsForm.setValue({ desktopImagesPerRow: 1, mobileImagesPerRow: 5 });

    await component.saveDisplaySettings();

    expect(persistSpy).not.toHaveBeenCalled();
    expect(component.settingsForm.invalid).toBe(true);
  });
});
