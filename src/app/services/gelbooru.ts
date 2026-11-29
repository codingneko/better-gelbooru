import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { from, map, Observable, of, throwError } from 'rxjs';

export interface GelbooruTag {
  name: string;
  count?: string | number;
  type?: string | number;
  ambiguous?: string | number;
}

export interface GelbooruPost {
  id: string | number;
  file_url?: string;
  file_ext?: string;
  preview_url?: string;
  sample_url?: string;
  tags?: string;
  rating?: string;
  score?: string | number;
  width?: string | number;
  height?: string | number;
  file_size?: string | number;
  created_at?: string;
  source?: string;
  md5?: string;
  user_id?: string | number;
}

export interface GelbooruCredentials {
  userId: string;
  apiKey: string;
}

export interface GelbooruDisplaySettings {
  desktopImagesPerRow: number;
  mobileImagesPerRow: number;
}

const API_URL = '/gelbooru-api';
const DATABASE_NAME = 'gelbooru';
const DATABASE_VERSION = 1;
const SETTINGS_STORE = 'settings';
const CREDENTIALS_KEY = 'credentials';
const DISPLAY_SETTINGS_KEY = 'display-settings';
const POSTS_PER_PAGE = 20;
const DEFAULT_DISPLAY_SETTINGS: GelbooruDisplaySettings = {
  desktopImagesPerRow: 5,
  mobileImagesPerRow: 1,
};

@Injectable({ providedIn: 'root' })
export class Gelbooru {
  private readonly http = inject(HttpClient);
  private readonly credentialState = signal<GelbooruCredentials | null>(null);
  private readonly displaySettingsState = signal(DEFAULT_DISPLAY_SETTINGS);
  private readonly persistenceErrorState = signal<string | null>(null);
  private readonly searchQueryState = signal('');
  private readonly postResultsState = signal<GelbooruPost[] | null>(null);
  private readonly postSearchLoadingState = signal(false);
  private readonly postSearchErrorState = signal<string | null>(null);
  private readonly postSearchTagsState = signal<string | null>(null);
  private readonly postPageState = signal(0);
  private readonly hasMorePostsState = signal(false);
  private readonly loadingMorePostsState = signal(false);
  private readonly postLoadErrorState = signal<string | null>(null);
  private databasePromise: Promise<IDBDatabase> | null = null;
  private postResultsGeneration = 0;
  readonly credentials = this.credentialState.asReadonly();
  readonly displaySettings = this.displaySettingsState.asReadonly();
  readonly persistenceError = this.persistenceErrorState.asReadonly();
  readonly searchQuery = this.searchQueryState.asReadonly();
  readonly postResults = this.postResultsState.asReadonly();
  readonly postSearchLoading = this.postSearchLoadingState.asReadonly();
  readonly postSearchError = this.postSearchErrorState.asReadonly();
  readonly hasMorePosts = this.hasMorePostsState.asReadonly();
  readonly loadingMorePosts = this.loadingMorePostsState.asReadonly();
  readonly postLoadError = this.postLoadErrorState.asReadonly();

  setSearchQuery(query: string): void {
    this.searchQueryState.set(query);
  }

  addTagToSearch(tag: string): void {
    const normalizedTag = tag.trim();
    if (!normalizedTag) {
      return;
    }

    const tags = this.searchQueryState().trim().split(/\s+/).filter(Boolean);
    if (tags.includes(normalizedTag)) {
      return;
    }

    this.searchQueryState.set([...tags, normalizedTag].join(' '));
  }

  clearPostResults(): void {
    this.postResultsGeneration++;
    this.postResultsState.set(null);
    this.postSearchTagsState.set(null);
    this.postPageState.set(0);
    this.hasMorePostsState.set(false);
    this.loadingMorePostsState.set(false);
    this.postLoadErrorState.set(null);
  }

  beginPostSearch(): void {
    this.postSearchLoadingState.set(true);
    this.postSearchErrorState.set(null);
  }

  setPostResults(posts: GelbooruPost[], tags: string): void {
    this.postResultsGeneration++;
    this.postResultsState.set(posts);
    this.postSearchTagsState.set(tags.trim());
    this.postPageState.set(0);
    this.hasMorePostsState.set(posts.length === POSTS_PER_PAGE);
    this.postLoadErrorState.set(null);
    this.postSearchLoadingState.set(false);
    this.postSearchErrorState.set(null);
  }

  failPostSearch(message: string): void {
    this.postSearchLoadingState.set(false);
    this.postSearchErrorState.set(message);
  }

  loadMorePosts(): void {
    const tags = this.postSearchTagsState();
    if (tags === null || !this.hasMorePosts() || this.loadingMorePosts()) {
      return;
    }

    this.loadingMorePostsState.set(true);
    this.postLoadErrorState.set(null);
    const generation = this.postResultsGeneration;

    this.searchPosts(tags, POSTS_PER_PAGE, this.postPageState() + 1).subscribe({
      next: (posts) => {
        if (generation !== this.postResultsGeneration) {
          return;
        }

        const existingPosts = this.postResultsState() ?? [];
        const postsById = new Map([...existingPosts, ...posts].map((post) => [post.id, post]));
        this.postResultsState.set([...postsById.values()]);
        if (posts.length > 0) {
          this.postPageState.update((page) => page + 1);
        }
        this.hasMorePostsState.set(posts.length === POSTS_PER_PAGE);
        this.loadingMorePostsState.set(false);
      },
      error: () => {
        if (generation !== this.postResultsGeneration) {
          return;
        }

        this.postLoadErrorState.set('Unable to load more images. Please try again.');
        this.loadingMorePostsState.set(false);
      },
    });
  }

  activateCredentials(credentials: GelbooruCredentials): void {
    this.credentialState.set({
      userId: credentials.userId.trim(),
      apiKey: credentials.apiKey.trim(),
    });
  }

  async initializeCredentials(): Promise<void> {
    try {
      const [savedCredentials, savedDisplaySettings] = await Promise.all([
        this.readSetting(CREDENTIALS_KEY),
        this.readSetting(DISPLAY_SETTINGS_KEY),
      ]);
      if (savedCredentials !== undefined) {
        if (!isGelbooruCredentials(savedCredentials)) {
          throw new Error('Saved Gelbooru credentials are invalid.');
        }
        this.activateCredentials(savedCredentials);
      }
      this.displaySettingsState.set(
        savedDisplaySettings === undefined
          ? DEFAULT_DISPLAY_SETTINGS
          : validateDisplaySettings(savedDisplaySettings),
      );
      this.persistenceErrorState.set(null);
    } catch (error) {
      this.persistenceErrorState.set(
        error instanceof Error ? error.message : 'Unable to load saved Gelbooru credentials.',
      );
    }
  }

  async persistCredentials(credentials: GelbooruCredentials): Promise<void> {
    const normalized = {
      userId: credentials.userId.trim(),
      apiKey: credentials.apiKey.trim(),
    };

    try {
      await this.writeSetting(CREDENTIALS_KEY, normalized);
      this.activateCredentials(normalized);
      this.persistenceErrorState.set(null);
    } catch (error) {
      this.persistenceErrorState.set(
        error instanceof Error ? error.message : 'Unable to save Gelbooru credentials.',
      );
      throw error;
    }
  }

  async clearCredentials(): Promise<void> {
    try {
      await this.deleteCredentials();
      this.credentialState.set(null);
      this.persistenceErrorState.set(null);
    } catch (error) {
      this.persistenceErrorState.set(
        error instanceof Error ? error.message : 'Unable to clear Gelbooru credentials.',
      );
      throw error;
    }
  }

  async persistDisplaySettings(settings: GelbooruDisplaySettings): Promise<void> {
    const validatedSettings = validateDisplaySettings(settings);
    try {
      await this.writeSetting(DISPLAY_SETTINGS_KEY, validatedSettings);
      this.displaySettingsState.set(validatedSettings);
      this.persistenceErrorState.set(null);
    } catch (error) {
      this.persistenceErrorState.set(
        error instanceof Error ? error.message : 'Unable to save display settings.',
      );
      throw error;
    }
  }

  getTagSuggestions(query: string, limit = 10): Observable<GelbooruTag[]> {
    let params = new HttpParams()
      .set('page', 'dapi')
      .set('s', 'tag')
      .set('q', 'index')
      .set('json', '1')
      .set('limit', limit)
      .set('orderby', 'count')
      .set('order', 'DESC')
      .set('name_pattern', `${query.trim()}%`);
    params = this.addCredentials(params);

    return this.http
      .get<unknown>(this.apiUrl(), { params })
      .pipe(map((response) => parseCollection(response, 'tag', isGelbooruTag)));
  }

  searchPosts(tags: string, limit = POSTS_PER_PAGE, page = 0): Observable<GelbooruPost[]> {
    const normalizedTags = tags.trim();
    let params = new HttpParams()
      .set('page', 'dapi')
      .set('s', 'post')
      .set('q', 'index')
      .set('json', '1')
      .set('limit', limit)
      .set('pid', page);
    if (normalizedTags) {
      params = params.set('tags', normalizedTags);
    }
    params = this.addCredentials(params);

    return this.http
      .get<unknown>(this.apiUrl(), { params })
      .pipe(map((response) => parseCollection(response, 'post', isGelbooruPost)));
  }

  getPostById(id: string | number): Observable<GelbooruPost | null> {
    let params = new HttpParams()
      .set('page', 'dapi')
      .set('s', 'post')
      .set('q', 'index')
      .set('json', '1')
      .set('id', id);
    params = this.addCredentials(params);

    return this.http
      .get<unknown>(this.apiUrl(), { params })
      .pipe(map((response) => parseCollection(response, 'post', isGelbooruPost)[0] ?? null));
  }

  getImageUrl(source: string): string {
    const url = new URL(source, 'https://gelbooru.com');
    if (url.protocol !== 'https:' || !/^img[1-9]\.gelbooru\.com$/.test(url.hostname)) {
      return source;
    }

    if (Capacitor.isNativePlatform()) {
      return url.href;
    }

    return `/gelbooru-image/${url.hostname}${url.pathname}${url.search}`;
  }

  loadImage(source: string): Observable<string> {
    if (!Capacitor.isNativePlatform()) {
      return of(this.getImageUrl(source));
    }

    let url: URL;
    try {
      url = new URL(source);
    } catch {
      return throwError(() => new Error('Invalid Gelbooru image URL.'));
    }

    if (url.protocol !== 'https:' || !/^img[1-9]\.gelbooru\.com$/.test(url.hostname)) {
      return throwError(() => new Error('Unsupported Gelbooru image host.'));
    }

    return from(
      CapacitorHttp.get({
        url: url.href,
        headers: { Referer: 'https://gelbooru.com/' },
        responseType: 'blob',
      }),
    ).pipe(
      map((response) => {
        if (response.status < 200 || response.status >= 300 || typeof response.data !== 'string') {
          throw new Error(`Unable to load Gelbooru image (${response.status}).`);
        }

        const contentType = Object.entries(response.headers).find(
          ([name]) => name.toLowerCase() === 'content-type',
        )?.[1];
        const mediaType = contentType?.split(';', 1)[0] || 'application/octet-stream';
        return `data:${mediaType};base64,${response.data}`;
      }),
    );
  }

  loadVideo(source: string): Observable<string> {
    if (!Capacitor.isNativePlatform()) {
      return of(this.getImageUrl(source));
    }

    let url: URL;
    try {
      url = new URL(source);
    } catch {
      return throwError(() => new Error('Invalid Gelbooru video URL.'));
    }

    if (url.protocol !== 'https:' || !/^img[1-9]\.gelbooru\.com$/.test(url.hostname)) {
      return throwError(() => new Error('Unsupported Gelbooru video host.'));
    }

    return from(
      CapacitorHttp.get({
        url: url.href,
        headers: { Referer: 'https://gelbooru.com/' },
        responseType: 'blob',
      }),
    ).pipe(
      map((response) => {
        if (response.status < 200 || response.status >= 300 || typeof response.data !== 'string') {
          throw new Error(`Unable to load Gelbooru video (${response.status}).`);
        }

        const contentType = Object.entries(response.headers).find(
          ([name]) => name.toLowerCase() === 'content-type',
        )?.[1];
        const mediaType = getVideoMediaType(contentType, url.pathname);
        const binary = atob(response.data);
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        return URL.createObjectURL(new Blob([bytes], { type: mediaType }));
      }),
    );
  }

  private apiUrl(): string {
    return Capacitor.isNativePlatform() ? 'https://gelbooru.com/index.php' : API_URL;
  }

  private addCredentials(params: HttpParams): HttpParams {
    const credentials = this.credentials();
    return credentials
      ? params.set('user_id', credentials.userId).set('api_key', credentials.apiKey)
      : params;
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) {
      return this.databasePromise;
    }

    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB is unavailable in this browser.'));
    }

    const databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
          database.createObjectStore(SETTINGS_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Unable to open IndexedDB.'));
      request.onblocked = () => reject(new Error('IndexedDB access is blocked by another tab.'));
    }).catch((error: unknown) => {
      this.databasePromise = null;
      throw error;
    });

    this.databasePromise = databasePromise;
    return databasePromise;
  }

  private async readSetting(key: string): Promise<unknown> {
    const database = await this.openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(SETTINGS_STORE, 'readonly');
      const request = transaction.objectStore(SETTINGS_STORE).get(key);
      let result: unknown;
      request.onsuccess = () => {
        result = request.result;
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () =>
        reject(transaction.error ?? new Error(`Unable to read saved setting "${key}".`));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error(`Reading saved setting "${key}" was aborted.`));
    });
  }

  private async writeSetting(key: string, value: unknown): Promise<void> {
    const database = await this.openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(SETTINGS_STORE, 'readwrite');
      transaction.objectStore(SETTINGS_STORE).put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error(`Unable to save setting "${key}".`));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error(`Saving setting "${key}" was aborted.`));
    });
  }

  private async deleteCredentials(): Promise<void> {
    const database = await this.openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(SETTINGS_STORE, 'readwrite');
      transaction.objectStore(SETTINGS_STORE).delete(CREDENTIALS_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Unable to clear saved credentials.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Clearing saved credentials was aborted.'));
    });
  }
}

function parseCollection<T>(
  response: unknown,
  key: 'tag' | 'post',
  isItem: (value: unknown) => value is T,
): T[] {
  const collection =
    Array.isArray(response) || (isRecord(response) && Array.isArray(response[key]))
      ? response
      : undefined;
  const items = Array.isArray(collection)
    ? collection
    : isRecord(collection)
      ? collection[key]
      : isEmptyResponse(response)
        ? []
        : undefined;

  if (!Array.isArray(items) || !items.every(isItem)) {
    throw new Error(`Unexpected Gelbooru ${key} API response.`);
  }

  return items;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isGelbooruTag(value: unknown): value is GelbooruTag {
  return (
    isRecord(value) &&
    typeof value['name'] === 'string' &&
    isOptionalStringOrNumber(value, 'count') &&
    isOptionalStringOrNumber(value, 'type') &&
    isOptionalStringOrNumber(value, 'ambiguous')
  );
}

function isGelbooruPost(value: unknown): value is GelbooruPost {
  return (
    isRecord(value) &&
    (typeof value['id'] === 'string' || typeof value['id'] === 'number') &&
    isOptionalString(value, 'file_url') &&
    isOptionalString(value, 'file_ext') &&
    isOptionalString(value, 'preview_url') &&
    isOptionalString(value, 'sample_url') &&
    isOptionalString(value, 'tags') &&
    isOptionalString(value, 'rating') &&
    isOptionalStringOrNumber(value, 'score') &&
    isOptionalStringOrNumber(value, 'width') &&
    isOptionalStringOrNumber(value, 'height') &&
    isOptionalStringOrNumber(value, 'file_size') &&
    isOptionalString(value, 'created_at') &&
    isOptionalString(value, 'source') &&
    isOptionalString(value, 'md5') &&
    isOptionalStringOrNumber(value, 'user_id')
  );
}

function isOptionalStringOrNumber(value: Record<string, unknown>, key: string): boolean {
  const field = value[key];
  return field === undefined || typeof field === 'string' || typeof field === 'number';
}

function isOptionalString(value: Record<string, unknown>, key: string): boolean {
  return value[key] === undefined || typeof value[key] === 'string';
}

function isEmptyResponse(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value['@attributes'])) {
    return false;
  }

  const count = value['@attributes']['count'];
  return count === 0 || count === '0';
}

function isGelbooruCredentials(value: unknown): value is GelbooruCredentials {
  return (
    isRecord(value) && typeof value['userId'] === 'string' && typeof value['apiKey'] === 'string'
  );
}

function validateDisplaySettings(value: unknown): GelbooruDisplaySettings {
  if (!isRecord(value)) {
    throw new Error('Saved image layout settings are invalid.');
  }

  const desktopImagesPerRow = value['desktopImagesPerRow'];
  const mobileImagesPerRow = value['mobileImagesPerRow'];
  if (!isIntegerInRange(desktopImagesPerRow, 2, 8) || !isIntegerInRange(mobileImagesPerRow, 1, 4)) {
    throw new Error('Saved image layout settings are invalid.');
  }

  return {
    desktopImagesPerRow,
    mobileImagesPerRow,
  };
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function getVideoMediaType(contentType: string | undefined, pathname: string): string {
  const declaredType = contentType?.split(';', 1)[0]?.trim().toLowerCase();
  if (declaredType?.startsWith('video/')) {
    return declaredType;
  }

  switch (pathname.split('.').pop()?.toLowerCase()) {
    case 'webm':
      return 'video/webm';
    case 'mov':
      return 'video/quicktime';
    default:
      return 'video/mp4';
  }
}
