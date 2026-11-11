import { Component, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { Gelbooru, GelbooruPost, GelbooruTag } from '../../services/gelbooru';

@Component({
  imports: [
    DecimalPipe,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  selector: 'app-search',
  styleUrl: './search.scss',
  templateUrl: './search.html',
})
export class Search implements OnInit {
  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly searchForm = new FormGroup({ tags: this.searchControl });
  readonly suggestions = signal<GelbooruTag[]>([]);
  readonly isLoadingSuggestions = signal(false);
  readonly suggestionError = signal('');

  readonly gelbooru = inject(Gelbooru);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => {
      const query = this.gelbooru.searchQuery();
      if (query !== this.searchControl.value) {
        this.searchControl.setValue(query);
      }
    });

    this.searchControl.valueChanges
      .pipe(
        tap((value) => this.gelbooru.setSearchQuery(value)),
        startWith(this.searchControl.value),
        map((value) => this.lastTag(value)),
        debounceTime(250),
        distinctUntilChanged(),
        tap((query) => {
          this.suggestionError.set('');
          this.isLoadingSuggestions.set(query.length > 0);
        }),
        switchMap((query) =>
          query
            ? this.gelbooru.getTagSuggestions(query).pipe(
                catchError(() => {
                  this.suggestionError.set('Unable to load tag suggestions.');
                  return of([]);
                }),
              )
            : of([]),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((tags) => {
        this.suggestions.set(tags);
        this.isLoadingSuggestions.set(false);
      });
  }

  ngOnInit(): void {
    this.search();
  }

  selectSuggestion(event: MatAutocompleteSelectedEvent): void {
    const value = this.searchControl.value;
    const prefix = value.replace(/\S*$/, '');
    this.searchControl.setValue(`${prefix}${event.option.value} `);
  }

  search(): void {
    const tags = this.searchControl.value.trim();
    if (this.gelbooru.postSearchLoading()) {
      return;
    }

    if (this.router.url !== '/') {
      void this.router.navigateByUrl('/');
    }

    this.gelbooru.beginPostSearch();
    this.gelbooru.clearPostResults();

    this.gelbooru
      .searchPosts(tags, 20, 0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (posts: GelbooruPost[]) => {
          this.gelbooru.setPostResults(posts, tags);
        },
        error: () => {
          this.gelbooru.failPostSearch('Unable to search Gelbooru right now.');
        },
      });
  }

  private lastTag(value: string): string {
    if (/\s$/.test(value)) {
      return '';
    }

    return value.split(/\s+/).at(-1) ?? '';
  }
}
