# Android port and browser deployment

Change name: `android-browser-8.1.0`. The application version in `package.json` is `0.8.0`. This change name is not that version.

## Why

The request is to port LearnHarness to Android and make it deployable in the browser.

## What changes

Browser deployment is a packaged server artifact for one owner, with no login, as the current single-owner browser server is. Its records stay one profile on that server, separate from the desktop app, and the two do not read the same files. The packaged server is an extra release artifact: it is part of the release, and the desktop release stays unchanged. It is not a docs-only runbook, a hosted service, a home-screen page, a trusted-network shared profile, or a profile per person. The package format, which host behaviors the browser performs, layout, and Android remain unresolved in [Clarifications](#clarifications).

The two capabilities are separate because an Android package and a browser deployment are different products in this repository today:

| Capability | Spec |
| --- | --- |
| `browser-deploy` | [specs/browser-deploy/spec.md](specs/browser-deploy/spec.md) |
| `android` | [specs/android/spec.md](specs/android/spec.md) |

`browser-deploy` states only the four answers below. `android` still adds no requirement.

## Behavior the repository already requires

LearnHarness is a Next.js application with an Electron desktop host. The server owns agent runs, conversation records, background work, and filesystem persistence. The browser projects those records into the lesson, practice, and knowledge-graph UI. That split is the current architecture (`docs/architecture.md`).

### Browser access that already exists

- `npm run dev` and `npm start` serve the UI to a browser. Both listen on `localhost` only. `npm run dev -- -H 0.0.0.0` opens that same server to other devices on a network the operator trusts. Host names other than `localhost` and IP addresses need `LH_ALLOWED_HOSTS`. Browser writes must come from the same origin as the page (`docs/development.md`, "Other devices on your network").
- Browser-only mode has no login. Anyone who can reach the port can read every chat and setting, change saved keys, and start agent turns. Connected browsers share the server's credentials, background-use consent, keys, and learning data.
- The documented model is trusted local or shared development, with one server owner per data and auth profile. Per-user isolation, remote ChatGPT callback routing, and credential import are not implemented. The docs say not to expose the server to untrusted users or the public Internet without an independent access gate.
- ChatGPT, GitHub Copilot, and Grok sign-in work in `npm run dev` and `npm start`. ChatGPT's callback listener is `127.0.0.1` on the server's machine, and sign-in is completed in a browser there. Packaged desktop refresh credentials stay in the Electron main process (`docs/architecture.md`, `docs/development.md`).
- There is no workflow that deploys this Next.js app or starts a preview environment. Desktop installers are the release artifact. After a person publishes a stable release, a separate website repository is notified (`.cursor/rules/feature-pipeline.mdc`, `docs/desktop-release.md`).
- `npm run build` then `npm start` serves a production build. `node scripts/build-server.mjs` and `node scripts/smoke-server.mjs --isolated --browser` assemble and check a standalone server and its browser UI. Those commands are checks, not a deployment.

### Android and packaging that already exist

- Desktop release targets in `electron-builder.yml` are macOS arm64 (DMG and ZIP), Windows x64 (NSIS), and Linux x64 (AppImage and deb). There is no Android target.
- The Electron window floor is 640 by 600 pixels (`electron/main.cjs`). Sidebar auto-close below 928 pixels runs only when the user agent contains `Electron` (`components/sidebar.tsx`). A plain browser tab does not take that path.
- The repository has no web app manifest and no `viewport` export in `app/layout.tsx`.
- The repository has no Dockerfile.

### Behaviors that stay on the machine running the server

- Learning records, jobs, the graph, settings, prompts, and plugin data are files under `LH_DATA_DIR` (default `data/` in development). Keys and custom-endpoint binding are `LH_AUTH_FILE`. Packaged desktop data lives under the OS user-data directory (`docs/getting-started.md`).
- File tools read the server user's filesystem, with the sensitive-path guard. A path attached in a session is not an upload. The desktop app can insert a local path from the paperclip or a drop. An ordinary browser cannot expose those paths; a person can paste a full path (`docs/getting-started.md`).
- PDF and SVG rendering run natively on the server (pdfjs with Skia, resvg). Demo execution uses Electron's browser helper, with system Chrome as fallback, on that same machine (`docs/architecture.md`).
- Parakeet runs on the machine hosting the server. With browser-only access from another device, that server runs the model, not the browser's device (`docs/parakeet-model.md`). Deepgram audio streams from the browser to Deepgram. For a custom transcription server, localhost is the machine running LearnHarness (`docs/getting-started.md`).
- Plugins are trusted local programs in the Next server and in the browser window. They are not a sandbox (`docs/architecture.md`).

The README states that if the project ever charges for anything, it will be for convenience such as managed keys or hosting, and that features remain runnable locally. That sentence does not define an Android client or a browser deployment.

## Impact

No code boundary, storage format, plugin, or user guide is selected. The areas a later design would have to name are `app/`, `components/`, `src/server/`, `src/agent/`, `src/core/`, `src/store/`, `electron/`, `plugins/`, `tests/`, and `docs/`. This stage does not choose among them.

## Related open work

Checked on `amosblomqvist/learnharness` before writing this proposal. None of the items below are merged into this tree. [CONTRIBUTING.md](../../CONTRIBUTING.md) says a board item is not agreement to implement, and that in-progress work should be coordinated with rather than reimplemented. The public work board is <https://github.com/users/amosblomqvist/projects/2>. This stage did not read which column each item is in.

Open issues that ask for mobile use, a phone layout, or a server reachable from other devices: [#119](https://github.com/amosblomqvist/learnharness/issues/119), [#230](https://github.com/amosblomqvist/learnharness/issues/230), [#732](https://github.com/amosblomqvist/learnharness/issues/732), [#764](https://github.com/amosblomqvist/learnharness/issues/764). [#109](https://github.com/amosblomqvist/learnharness/issues/109) asks for ChatGPT sign-in when the browser is not on the server machine. [#267](https://github.com/amosblomqvist/learnharness/issues/267) announces a separate Android app, Reasoned, outside this repository.

Open pull requests that touch a phone layout, a server mode, device transfer, or a native companion, and are not part of this tree: [#243](https://github.com/amosblomqvist/learnharness/pull/243), [#257](https://github.com/amosblomqvist/learnharness/pull/257), [#393](https://github.com/amosblomqvist/learnharness/pull/393), [#436](https://github.com/amosblomqvist/learnharness/pull/436), [#734](https://github.com/amosblomqvist/learnharness/pull/734), [#736](https://github.com/amosblomqvist/learnharness/pull/736), [#737](https://github.com/amosblomqvist/learnharness/pull/737), [#900](https://github.com/amosblomqvist/learnharness/pull/900), [#1078](https://github.com/amosblomqvist/learnharness/pull/1078), [#1181](https://github.com/amosblomqvist/learnharness/pull/1181) (draft; its description limits the companion to iOS and defers Android). Closed and unmerged: [#333](https://github.com/amosblomqvist/learnharness/pull/333), [#378](https://github.com/amosblomqvist/learnharness/pull/378).

Those proposals disagree with each other. This change does not adopt any of them.

## Clarifications

Questions 1 through 4 are resolved. Questions 5 through 12 are unresolved. No unanswered question is assumed.

### 1. What "deployable in the browser" adds

`npm run dev` and `npm start` already serve the existing UI to a browser on localhost, and a trusted network can reach that server with a host flag. No workflow deploys the app. What observable behavior is required beyond that: a documented way to run the existing server, a packaged server artifact, a hosted service, an installable page on a phone home screen, or another outcome?

**Status:** resolved

**Answer:** "deployable in the browser" means a packaged server artifact. Not a docs-only runbook, not a hosted service, and not a home-screen page.

The answer does not choose the package format or the bind address. How the artifact relates to the desktop release is clarification 4.

### 2. Who can open a deployed server

Browser-only mode has no login. Anyone who can reach the port can read and change the single shared profile. Per-user isolation is not implemented, and the documented access gate for untrusted or public exposure is not implemented. Who may reach the server, and what, if anything, separates one person from another?

**Status:** resolved

**Answer:** one owner, no login, same as today. Not a trusted-network shared profile and not a profile per person.

Today's browser server is one owner per data and auth profile, with no login. This answer selects that model. Where that profile lives is clarification 3. How the artifact relates to the desktop release is clarification 4. This answer does not choose which desktop-host behaviors the browser performs.

### 3. Where browser-deployment records live

Records and keys are one filesystem profile on the machine running the server. Packaged desktop builds use a different path under the OS user-data directory. Does a browser deployment keep that single server profile, and do the desktop app and the browser read the same files?

**Status:** resolved

**Answer:** records stay one profile on the server, separate from the desktop app. Desktop and browser do not read the same files.

The answer does not choose the profile's directory path.

### 4. How browser deployment relates to the desktop release

Published artifacts are the macOS, Windows, and Linux desktop installers. A person publishes the desktop draft. CI does not deploy the Next.js app. Does a browser deployment become a release artifact, and does the desktop release stay as it is?

**Status:** resolved

**Answer:** the packaged server is an extra release artifact. The desktop release stays unchanged. It does not replace the desktop release, and it is part of the release.

The answer does not choose the package format.

### 5. Which desktop-host behaviors a browser must perform

The current split leaves local path picking, the Electron window floor and sidebar auto-close, demo execution, native PDF and SVG rendering, Parakeet, and packaged subscription refresh on the machine or shell that hosts the server. An ordinary browser can paste a file path and can stream dictation audio to Deepgram. ChatGPT sign-in in web/dev completes on the server machine. Which of these must succeed from an ordinary browser, and which stay on the desktop host?

### 6. Whether the browser layout changes

The current browser chrome has no narrow-viewport contract in this tree. Electron will not open below 640 by 600. Is a layout change part of browser deployment, and for which widths and input types?

### 7. What the Android port is

There is no Android packaging target. Is the required artifact an application that runs LearnHarness on the Android device, a client of a server running elsewhere, the existing UI opened in an Android browser, or another artifact?

### 8. Which machine runs the server for an Android learner

Agent runs, records, jobs, and file tools belong to the server process and to that process's filesystem. If the learner is on Android, which machine runs the server, and which files may the agent read?

### 9. Whether desktop and Android share records

The product does not sync two profiles. Must an answer entered on Android show up in the desktop app, and the reverse? If they must, what store do they share?

### 10. Which activities Android must support

Teaching, practice, the knowledge graph, settings, dictation, local files, demos, plugins, and the desktop updater are separate current behaviors. Which of them must work on Android?

### 11. How Android is distributed

Is the distribution a Play Store listing, a sideloaded package, a page in the phone's browser, or another channel? Who signs it, and does it join the desktop release process?

### 12. Whether this change waits for the open proposals

The issues and pull requests listed above are already open and are not merged. Should this change wait for one of them, or continue on its own after these questions are answered?
