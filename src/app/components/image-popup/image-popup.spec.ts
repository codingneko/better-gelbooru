import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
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
            post: {
              id: 123,
              sample_url: 'https://example.com/sample.jpg',
              preview_url: 'https://example.com/preview.jpg',
              tags: 'cat',
            },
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
  });

  it('closes the popup and navigates to the full image view', () => {
    component.openFullImage();

    expect(closeDialog).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/image', 123]);
  });
});
