# Gelbooru

An Angular and Capacitor app for searching Gelbooru posts, previewing images and videos, and
viewing post details.

## Requirements

- Node.js 22.22.3 or newer in the supported Node 22 line
- npm (the version declared in `package.json` is preferred)
- For Android development: Android Studio, JDK 21, Android SDK Platform 36, and Android SDK
  Build-Tools 36.0.0

## Install

To install the android application head to Releases and pick the latest .apk file. If you want to build the application in a different way or deploy a web version, read on.

Clone the repository, enter the project directory, and install the locked dependencies:

```bash
git clone <repository-url>
cd Gelbooru
npm ci
```

Replace `<repository-url>` with the URL of your fork or the repository you have access to.

## Run the Angular app

Start the development server:

```bash
npm start
```

Open <http://localhost:4200/>. The Angular development server uses `proxy.conf.cjs` to proxy
Gelbooru API and image requests. No separate proxy service is needed for local browser development.

## Build the Angular app

Create an optimized production build:

```bash
npm run build
```

The generated browser app is written to `dist/gelbooru/browser/`.

Run the unit tests with:

```bash
npm test -- --watch=false
```

Check formatting for files you changed with:

```bash
npx prettier --check path/to/file
```

## Build and run the Android app

Install Android Studio and its SDK components listed under [Requirements](#requirements). Make
sure JDK 21 is selected for Gradle, then build the web app and sync it to Capacitor:

```bash
npm run build:android
```

This command runs an Angular production build and copies the web assets and Capacitor plugins into
the Android project.

To open the project in Android Studio:

```bash
npm run android:open
```

To build a debug APK from the command line:

```bash
cd android
./gradlew assembleDebug
```

The APK is created at
`android/app/build/outputs/apk/debug/app-debug.apk`. To run on a connected device or emulator:

```bash
npm run android:run
```

For a release build, first configure release signing in your local Android/Gradle environment.
Never commit a signing keystore, passwords, or other credentials. Then build with:

```bash
cd android
./gradlew assembleRelease
```

Without signing configured, Gradle produces an **unsigned** release APK under
`android/app/build/outputs/apk/release/`. It must be signed with your release key before normal
installation or distribution. Keep the same signing key safe; Android uses it to authorize future
app updates.

### Android networking notes

The development proxy is for browser development only. On Android, the app calls Gelbooru directly
and uses Capacitor's native HTTP client for API requests and media, so a separately hosted proxy is
not required. Native video requests include Gelbooru's referrer and buffer the video before
playback; large videos may take longer to start and use significant memory.

## Contributing

1. Fork the repository and create a focused branch from the current main branch.
2. Keep changes scoped to the issue or feature, follow the existing Angular and TypeScript patterns,
   and avoid committing generated output, credentials, signing keys, or local configuration.
3. Add or update tests for behavior changes.
4. Before opening a pull request, run:

   ```bash
   npm test -- --watch=false
   npm run build
   ```

5. For Android-facing changes, also run `npm run build:android` and build or launch the Android
   project to validate the native integration.
6. Open a pull request describing the change, how it was tested, and any known limitations.

## License

This project is licensed under **GNU GPL v3 only** (`GPL-3.0-only`). See [LICENSE](./LICENSE) for
the SPDX identifier and a link to the complete license text published by the Free Software
Foundation.

## Useful references

- [Angular documentation](https://angular.dev/)
- [Angular CLI](https://angular.dev/tools/cli)
- [Capacitor documentation](https://capacitorjs.com/docs)
- [Gelbooru API documentation](https://gelbooru.com/index.php?page=wiki&s=view&id=18780)
