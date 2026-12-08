# Design

This approach follows [specs/android/spec.md](specs/android/spec.md). It does not add browser deployment. It does not change the approved requirements.

## Approach

The desktop host already runs LearnHarness by starting the Next.js standalone server on the same machine and showing the existing UI in the application. `electron/main.cjs` spawns `.next/standalone/server.js` with `HOSTNAME=127.0.0.1`, `LH_DATA_DIR`, and `LH_AUTH_FILE`. `scripts/build-server.mjs` curates that server payload.

The Android application uses that same split on the device. A new host, beside `electron/`, starts that standalone server on `127.0.0.1` on the Android device and shows the existing UI in an application-owned view of that loopback origin. The person's system browser is not the application.

That keeps teaching, practice, the knowledge graph, settings, local files, demos, and plugins on the existing server and UI. A separate native rewrite of those surfaces would change approved behavior, so this design does not do that.

## Where the code lives

| Area | Role in this change |
| --- | --- |
| `app/`, `components/` | Existing UI, shown by the Android host. No second Android UI. |
| `src/server/`, `src/agent/`, `src/core/`, `src/store/` | Existing server, running on the Android device. |
| `plugins/`, `scripts/build-server.mjs`, `scripts/plugin-loader.cjs` | Existing plugin payload and loader, shipped inside the on-device server. |
| `electron/`, `electron-builder.yml` | Desktop host and desktop installers. No Android target is added here. |
| `android/` | New application host: process launch, loopback UI, and the sideloaded package. |

The server payload is the standalone tree `scripts/build-server.mjs` already builds, run by a Node runtime packaged inside the Android application. The launch sets `HOSTNAME` to `127.0.0.1` and points `LH_DATA_DIR` and `LH_AUTH_FILE` at an application-private directory on that device. The desktop profile is a different directory on another machine. This change does not read it.

## Decisions

1. **Same server, on the device.** Agent runs, records, jobs, settings, the graph, and plugins stay in the existing server process. The process runs on the Android device, bound to loopback, as the desktop child server is.
2. **Application-owned view.** The UI is the existing Next.js UI inside the application. It is not opened in the Android system browser.
3. **arm64 sideload package.** The package is an APK installed outside Google Play. `@napi-rs/canvas` and `@resvg/resvg-js` already publish Android arm64 binaries, and PDF and SVG rendering use those paths. The package targets that ABI. `electron-builder.yml` stays the desktop release.
4. **Files stay on the device.** Local files use the existing read-only file tools and the sensitive-path guard in `src/agent/tools/fs-shared.ts`, against the filesystem that Android process can read. Paths stay paths. This design does not add an upload store or an allowed-folders setting.
5. **Demos keep the current checker.** `src/agent/subagents/headless.ts` still executes demo HTML and reports console errors, failed requests, and uncaught errors. PDF and SVG rendering stay on resvg and Skia, not on a browser. The Electron `--browser-service` binary does not exist on Android, so the Android host provides the on-device CDP browser target that binary provides on the desktop. Demo results are still checked before delivery.
6. **Dictation is out of the Android package.** `sherpa-onnx-node` and the Parakeet model are not part of the Android server bundle. Desktop dictation is unchanged. The Android application does not have to make dictation succeed.
7. **Sync is feature 8.2.0.** Each device keeps its own filesystem profile. This change does not add a Git remote, a GitHub client, a sync control, or a merge between the Android profile and the desktop profile. Records showing up in both places is the GitHub sync in feature 8.2.0.

## Risks

- A Node runtime that can run the standalone server and load Android arm64 N-API addons has to be packaged in the APK. This repository has not run that server on Android.
- The demo CDP target has to speak the existing `BROWSER_SERVICE_CDP` handshake. If the Android host cannot provide that on-device target, demos cannot keep the current contract. The requirement stays. The implementation would stop rather than ship an untested demo or drop demos.
- `@silvia-odwyer/photon-node` has no Android binary in the lockfile. Image conversion already continues when Photon does not load. Local-file display still depends on the existing image path.
- Android storage limits which directories the process can read. The file tools do not gain a new policy in this design. If the process-visible directories cannot satisfy local files, that is a requirements gap, not a new picker or upload model to invent here.
- A community plugin with a desktop-only native module will fail to load on the device. Plugins stay trusted local code, with the same loader, not a sandbox.
- The shared UI can still show a microphone. Dictation is not a required Android activity, and this design does not add a separate dictation control.

## Out of scope

Browser deployment, Google Play, a remote LearnHarness server, GitHub sync, desktop installer changes, and a native rewrite of the lesson UI.
