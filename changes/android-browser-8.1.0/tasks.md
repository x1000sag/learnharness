# Tasks

Ordered work for [specs/android/spec.md](specs/android/spec.md) and [design.md](design.md). Carry these out in order. Browser deployment, Google Play, a remote LearnHarness server, GitHub sync, desktop installer changes, and a native rewrite of the lesson UI stay out of this change. This change does not merge the open upstream mobile pull requests.

## 1. Application host

- [ ] Add `android/` as the application host beside `electron/`. It shows the existing UI from `app/` and `components/` in an application-owned view of the on-device loopback origin. The view is part of the application. The host has no server-address setting and does not hand the UI to the Android system browser. `electron/` and `electron-builder.yml` stay the desktop host and desktop targets.
  - **Verification:** On an arm64 Android device, opening the installed application shows the LearnHarness UI inside the application at `http://127.0.0.1:<port>` on that device. The host source has no remote server address. `electron-builder.yml` still targets only macOS arm64, Windows x64, and Linux x64.
  - **Requirements:** On-device Android application.

## 2. Server on the device

- [ ] Package an Android arm64 Node runtime and the standalone server tree from `scripts/build-server.mjs` inside the application. The host starts that `server.js` on the same device with `HOSTNAME=127.0.0.1`, and with `LH_DATA_DIR` and `LH_AUTH_FILE` under the application-private directory. Include the published `@napi-rs/canvas-android-arm64` and `@resvg/resvg-js-android-arm64` packages in that payload. Leave `@silvia-odwyer/photon-node` on its existing optional path. The desktop profile is not a directory this server reads.
  - **Verification:** While the application is open, `http://127.0.0.1:<port>` on the device answers from that on-device process, and `LH_DATA_DIR` and `LH_AUTH_FILE` are inside the application-private directory. A pure launch-env test in `tests/` asserts loopback plus those two paths. The Android payload contains the arm64 canvas and resvg packages. Desktop `npm test` still passes.
  - **Requirements:** Server on the same device. Supported activities (the server those activities run on).

## 3. Teaching, practice, knowledge graph, and settings

- [ ] Use the existing screens for these activities. Home is the knowledge graph (`components/home.tsx`). New teach and practice sessions start at `app/chat/new/page.tsx`. A session opens at `app/chat/[id]/page.tsx`. Settings opens at `app/settings/page.tsx`. A model turn uses the same provider settings as the existing server.
  - **Verification:** On the device, the graph, a new teach session, a new practice session, and settings each render from the on-device server. Creating a session writes its chat record under the device `LH_DATA_DIR`. Existing chat, graph, and settings tests in `npm test` pass.
  - **Requirements:** Supported activities (teaching, practice, the knowledge graph, settings).

## 4. Local files

- [ ] Keep the read-only file tools and the sensitive-path guard in `src/agent/tools/fs-shared.ts`. They read the filesystem the Android process can read. Paths stay paths. If those tools cannot read a learner file from the process-visible directories, stop and report that requirements gap.
  - **Verification:** On the device, a file-tool read of a path in the process-visible directory returns that file, and a sensitive path is still refused. The diff adds no upload store and no allowed-folders setting. Existing file-tool tests pass.
  - **Requirements:** Supported activities (local files).

## 5. Demos

- [ ] Provide an on-device browser-service entry the server can spawn. It prints `BROWSER_SERVICE_CDP <port>` and serves `http://127.0.0.1:<port>/json/version` with `webSocketDebuggerUrl`. `src/agent/subagents/headless.ts` keeps executing demo HTML and reporting console errors, failed requests, and uncaught errors. PDF and SVG rendering stay on resvg and Skia. The desktop Electron `--browser-service` path stays as it is. If the Android host cannot produce this handshake, stop. Demos stay required.
  - **Verification:** `tests/browser-service.test.ts` still passes for the handshake parser. On the device, one demo run returns a checked result through `headless.ts`. A PDF or SVG render uses the arm64 native packages from task 2.
  - **Requirements:** Supported activities (demos).

## 6. Plugins

- [ ] Ship `scripts/plugin-loader.cjs` and the `core-plugins/` payload inside the on-device server, using the curation `scripts/build-server.mjs` already performs. Community plugins remain under the device data directory `<learning data>/plugins/<id>/`. Plugins stay trusted local code loaded by that loader.
  - **Verification:** On the device, each core id in `core-plugins.json` (`flashcards`, `coding-questions`, `drawing-pad`, `rich-code-blocks`) opens through `app/plugins/[pluginId]/[viewId]/page.tsx` from the on-device server. `npm run plugins:setup` and the existing plugin tests pass.
  - **Requirements:** Supported activities (plugins).

## 7. Dictation stays off the Android payload

- [ ] Omit `sherpa-onnx-node`, its platform package, and Parakeet model files from the Android server payload. The desktop copy in `scripts/build-server.mjs` still includes the desktop sherpa runtime. The shared composer can still show a microphone. This change does not add a dictation control and does not have to make dictation succeed on Android.
  - **Verification:** The Android server payload contains no `sherpa-onnx-node` files and no `parakeet-tdt` model. A desktop standalone build still copies the desktop sherpa runtime. Desktop dictation docs in `docs/parakeet-model.md` stay as they are.
  - **Requirements:** Supported activities (dictation is not required).

## 8. Records stay local to this change

- [ ] Keep Android records in the on-device `LH_DATA_DIR` profile. Do not add a Git remote, a GitHub client, a sync control, or a merge with the desktop profile. The install note from task 10 states that records show up on both Android and desktop through the GitHub sync in feature 8.2.0, which this change does not implement.
  - **Verification:** Review of `android/` and the server diff shows no GitHub client, no Git remote setup, and no sync setting. A chat written on the device is present only under that device's `LH_DATA_DIR`.
  - **Requirements:** Records in both places through feature 8.2.0.

## 9. Sideloaded arm64 package

- [ ] Build a signed arm64 APK from `android/` that Android can install outside Google Play. Distribution of this change is that APK. `electron-builder.yml`, `.github/workflows/ci.yml`, and `.github/workflows/release.yml` stay on their current desktop jobs. The desktop release verify step still expects exactly 11 assets.
  - **Verification:** The APK installs on an arm64 Android device by sideload. The package is arm64. The three desktop files above have no Android target and no Play publishing config.
  - **Requirements:** Sideloaded package. On-device Android application (the installed application in its scenario).

## 10. Install note

- [ ] Add an install note to `docs/getting-started.md` for the sideloaded arm64 APK. It says the application and its LearnHarness server run on the device, dictation is not part of this package, and records show up in both places through feature 8.2.0. `docs/desktop-release.md` stays the desktop installer guide.
  - **Verification:** The new note matches the Android spec and the design. It does not describe browser deployment or a Google Play listing. `docs/desktop-release.md` still describes only the desktop installers.
  - **Requirements:** On-device Android application. Server on the same device. Records in both places through feature 8.2.0. Supported activities (dictation is not required). Sideloaded package.

## 11. Desktop regression

- [ ] Run `npm run typecheck`, `npm test`, and `npm run lint` after the tasks above. Desktop launch, desktop packaging targets, and desktop dictation stay in place.
  - **Verification:** All three commands pass. `electron/main.cjs` still starts the desktop server on `127.0.0.1` with `LH_DATA_DIR` and `LH_AUTH_FILE`. `electron-builder.yml` is unchanged.
  - **Requirements:** Guards every requirement above against a desktop behavior change.
