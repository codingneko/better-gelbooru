import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Gelbooru } from '../../services/gelbooru';
import { Index } from './index';

describe('Index', () => {
  let component: Index;
  let fixture: ComponentFixture<Index>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Index],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Index);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the result count with the index page images', () => {
    component.gelbooru.setPostResults([{ id: 1 }, { id: 2 }], 'cat');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Found 2 posts.');
  });

  it('shows post search status messages on the index page', () => {
    component.gelbooru.beginPostSearch();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Searching Gelbooru');

    component.gelbooru.failPostSearch('Unable to search Gelbooru right now.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to search Gelbooru right now.');
  });
});
