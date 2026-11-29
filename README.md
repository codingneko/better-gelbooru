# Gelbooru

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.2.6.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Android app

The Angular app can be packaged for Android with Capacitor:

1. Install Android Studio with the Android SDK and a compatible JDK (JDK 21 for Capacitor 8).
2. Build the web app and sync it into the Android project:

   ```bash
   npm run build:android
   ```

3. Open the native project in Android Studio:

   ```bash
   npm run android:open
   ```

The Android project is generated under `android/`. To refresh its web assets after changes,
run `npm run build:android`.

The Gelbooru and image proxy routes in `proxy.conf.cjs` are for browser development only.
The Android app sends API requests directly to Gelbooru and loads image files through
Capacitor's native HTTP client, so no separately hosted proxy is required. Native video
playback also uses the native client to attach Gelbooru's referrer before handing the
downloaded media to the platform player. This buffers each video before playback, which
can use significant memory for large files.

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
