# Android port

Change name: `android-browser-8.1.0`. The application version in `package.json` is `0.8.0`. This change name is not that version.

## Why

The request is to port LearnHarness to Android. Browser deployment was withdrawn. This change is Android only.

## What changes

The product gains an Android application that runs LearnHarness on the device. The LearnHarness server for that application runs on the same device. The application is not a client of a server on another machine, and it is not the existing UI opened in an Android browser.

Teaching, practice, the knowledge graph, settings, local files, demos, and plugins work on that device. Dictation is not required.

Android and desktop records show up in both places through a GitHub store. That sync is feature 8.2.0. This change does not implement it.

The application is distributed as a sideloaded package. It is not on Google Play.

| Capability | Spec |
| --- | --- |
| `android` | [specs/android/spec.md](specs/android/spec.md) |

`browser-deploy` is not a capability of this change. Its spec is removed. The earlier browser answers are not requirements.

## Behavior the repository already requires

LearnHarness is a Next.js application with an Electron desktop host. The server owns agent runs, conversation records, background work, and filesystem persistence. The browser projects those records into the lesson, practice, and knowledge-graph UI (`docs/architecture.md`).

The desktop host in `electron/main.cjs` starts the standalone server from `scripts/build-server.mjs` on `127.0.0.1` and sets `LH_DATA_DIR` and `LH_AUTH_FILE`. Desktop release targets in `electron-builder.yml` are macOS arm64, Windows x64, and Linux x64. There is no Android target.

Demos execute in the app's browser helper, with system Chrome as fallback. PDF and SVG rendering stay on the server (pdfjs with Skia, resvg). File tools read the server process's filesystem under the sensitive-path guard. Plugins are trusted local programs in that server. Dictation's on-device Parakeet model runs on the machine that hosts the server.

## Impact

The design is [design.md](design.md). It does not change the requirements in the Android spec. No product code is in this change yet.

## Related open work

Open Android, phone, and self-host issues and pull requests on `amosblomqvist/learnharness` are not adopted. This change does not wait for them. The public work board is <https://github.com/users/amosblomqvist/projects/2>.

## Clarifications

Every clarification below is resolved. No question is left open.

### 1–6. Browser deployment

**Status:** withdrawn

Browser deployment was withdrawn. 8.1.0 is Android only. The earlier answers about a packaged server artifact, login, records, release membership, host behaviors, and layout are not requirements.

### 7. What the Android port is

There is no Android packaging target. Is the required artifact an application that runs LearnHarness on the Android device, a client of a server running elsewhere, the existing UI opened in an Android browser, or another artifact?

**Status:** resolved

**Answer:** the Android port is an application that runs LearnHarness on the Android device itself. Not a client of a remote server, and not the existing UI in an Android browser.

### 8. Which machine runs the server for an Android learner

Agent runs, records, jobs, and file tools belong to the server process and to that process's filesystem. If the learner is on Android, which machine runs the server, and which files may the agent read?

**Status:** resolved

**Answer:** the LearnHarness server for the Android app runs on the same Android device. Not on another machine.

### 9. Whether desktop and Android share records

The product does not sync two profiles. Must an answer entered on Android show up in the desktop app, and the reverse? If they must, what store do they share?

**Status:** resolved

**Answer:** Android and desktop records must show up in both places. The shared store is GitHub, and that sync is feature 8.2.0, not something 8.1.0 implements itself.

### 10. Which activities Android must support

Teaching, practice, the knowledge graph, settings, dictation, local files, demos, plugins, and the desktop updater are separate current behaviors. Which of them must work on Android?

**Status:** resolved

**Answer:** Android must support teaching, practice, the knowledge graph, settings, local files, demos, and plugins. Dictation is not required.

### 11. How Android is distributed

Is the distribution a Play Store listing, a sideloaded package, a page in the phone's browser, or another channel? Who signs it, and does it join the desktop release process?

**Status:** resolved

**Answer:** Android is distributed as a sideloaded package, not Google Play and not both.

### 12. Whether this change waits for the open proposals

The open upstream mobile issues and pull requests are not merged. Should this change wait for one of them, or continue on its own path?

**Status:** resolved

**Answer:** do not wait for the open upstream mobile issues and pull requests. Continue on this change's own path.
