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
});
