# Proposal: Git commit and push of session chats and the knowledge graph

Feature 8.2.0. Stage: clarify.

## Why

Saved teaching and practice sessions and the knowledge graph exist only as local files under the learning-data directory. The LearnHarness application repository ignores `data/`, and nothing in the product commits those records or pushes them to a git repository.

The requested behavior is a git integration that commits the user's session data — chats and the knowledge graph — and pushes that commit to a repository. Android (feature 8.1.0, an on-device app whose server runs on the device) and the desktop app share those learning records by committing and pushing them to a private GitHub repository the learner names. The app does not create that repository.

## What Changes

- The product commits stored chats, the graph ledger (`graph/nodes.jsonl` and `graph/chains.jsonl`), the other graph files, and `prompts/`, and pushes that commit to the private GitHub repository the learner names. The commit does not include `jobs/`, `settings.json`, or plugin data. The app does not create that repository. The push leaves the LearnHarness application repository's history unchanged.
- The Android app from feature 8.1.0 (on-device app and on-device server) and the desktop app both do that commit and push. That is how the two share learning records.
- The running app keeps reading and writing those records in the local learning-data stores. A push publishes a commit of records the server has already saved.
- Provider keys and subscription credential files stay out of that commit. They already live outside the chat and graph stores.
- The session markdown export (`GET /api/chats/:id/markdown`) stays a separate, user-facing rendering of one session.

No scenario in the spec states when a push starts, how one device receives the other's commits, or what happens when the remote history has diverged. Those decisions are unresolved below.

## Capabilities

### New Capabilities

- `git-session-push`: commit stored chats, the graph ledger, the other graph files, and prompts, and push that commit to the private GitHub repository the learner names, from the Android on-device app and from the desktop app. Jobs, settings, and plugin data stay out. Spec: `specs/git-session-push/spec.md`.

### Modified Capabilities

None. This repository has no existing spec library. Local chat and graph persistence, version refusal, and the session markdown export keep their current behavior.

## Impact

- **Storage.** Learning data is `LH_DATA_DIR` (packaged desktop: `userData/data`; development default: repo `data/`). Session chats are one `chats/<id>.json` per conversation (`ChatRecord`: native messages, optional plan, usage, side conversations, per-session model settings, image snapshots, schema version). The knowledge graph's stored propositions and chains are `graph/nodes.jsonl` and `graph/chains.jsonl`. Edges are derived on read and have no ledger. Credential files (`auth.json`, `chatgpt-credentials.json`, `github-copilot-credentials.json`, `xai-credentials.json`) stay beside `LH_AUTH_FILE`, outside that directory.
- **Code boundaries.** The records are owned by `src/store/` (chat and graph adapters) and composed by `src/server/`. `app/` is HTTP transport. `components/` projects saved records into the lesson, practice, and graph UI. `electron/` sets the desktop data directory. Feature 8.1.0 places an app and its server on the Android device. Which boundary, or a plugin, performs the commit and push is not decided.
- **Plugins.** Optional capabilities that do not belong in core are plugins, and the plugin host is still under development. This proposal does not place the integration in core or in a plugin.
- **Docs.** A user-facing or maintainer guide will be needed once the unresolved questions have answers. This stage does not add one.

## Existing work

This behavior is not implemented on this repository's `main`. `x1000sag/learnharness` has no issue or pull request for it.

On `amosblomqvist/learnharness`, issue [#108](https://github.com/amosblomqvist/learnharness/issues/108) (open) and pull request [#703](https://github.com/amosblomqvist/learnharness/pull/703) (open, not merged) propose a broader desktop git sync, including pull, settings, jobs, and conflict UI. The maintainer has not answered the questions on #108. [CONTRIBUTING.md](../../CONTRIBUTING.md) says a board item is not agreement to implement a proposal. The public work board named there (`https://github.com/users/amosblomqvist/projects/2`) did not return its items from this environment. This change does not adopt #108 or #703.

## Clarifications

### Sharing Android and the desktop app

**Status:** decided

**Answer:** Android (8.1.0, on-device app and server) and the desktop app must share learning records by committing and pushing to GitHub.

Both apps commit the learner's saved learning records and push those commits to GitHub. Feature 8.1.0's Android server runs on the device. The repository they push to is decided under Remote. How a push authenticates is decided under Auth. Which files a commit includes is decided under What is committed. This answer does not choose when a push runs, how one device receives the other's commits, or what happens when the two histories diverge.

### Remote

**Status:** decided

**Answer:** The remote is a private GitHub repository the learner names. The app does not create it, and it is not public.

GitHub remains the host from the sharing answer above. The learner names the private repository that receives the push. The app does not create a repository.

### Auth

**Status:** decided

**Answer:** Push authenticates with an SSH key on the machine. Not GitHub OAuth in the app, and not a personal access token.

`auth.json` and the subscription credential files remain model-provider secrets. They are not this git login.

### What is committed

**Status:** decided

**Answer:** Commits include stored chats, the graph ledger (nodes and chains), other graph files, and prompts. Do not include jobs, settings, or plugin data.

Stored chats are `chats/<id>.json`. The graph ledger is `graph/nodes.jsonl` and `graph/chains.jsonl`. The other graph files are `graph/sessions.jsonl`, `graph/coverage.jsonl`, `graph/sources.json`, `graph/source-organization.json`, `graph/positions.json`, `graph/render-settings.json`, and `graph/format.json`. Prompts are the files under `prompts/`.

Jobs are `jobs/`. Settings are `settings.json`. Plugin data is `core-plugin-data/` and community `plugins/<id>/data/`.

A local deletion of a chat or graph record is decided under Local deletion. Unresolved: whether a prompt removed locally is removed in the next commit. Whether `themes/`, `dictation/models/`, `debug/`, original imported note files, or community plugin package files outside plugin data are included is not decided. `graph/sources.json` is imported-notes bookkeeping, not the original note contents.

### Local deletion

**Status:** decided

**Answer:** A local deletion of a chat or graph record removes that file in the next commit. It does not remain in the repository.

### Conflict handling

Unresolved. The product does not merge chat files or graph ledgers, and it does not define a result when GitHub has commits the local copy lacks. The sharing answer above is commit and push. Whether this feature fetches GitHub commits and applies them to local chats and the graph is not decided.

Facts that an answer has to live with: a chat record stamped newer than this build is refused on read; a newer `graph/format.json` makes graph-family reads throw; while a turn or extraction is running, the server process is the writer of these files.

### When push happens

Unresolved. The product does not define whether a push is manual, follows a save, waits, runs on quit, or waits until no turn, job, or extraction is running. It does not define whether a push blocks learning, or what the learner sees when a push succeeds or fails.

### Optional and default

Unresolved. Whether the learner turns the integration on, and what the default is, are not decided.

### Hosts

Decided: the desktop app, and Android 8.1.0 with its on-device app and on-device server. Both commit and push, as answered under Sharing Android and the desktop app.

Unresolved: whether desktop development and the plain Next server also push. Both already persist the same learning-data stores as the desktop app.

### Core or plugin

Unresolved. Whether the integration is core product behavior or a plugin is not decided.

### Commit identity

Unresolved. The author name and email recorded on the session-data commit are not decided.

### Upstream proposal

Unresolved. Whether this feature waits for, follows, or stays independent of `amosblomqvist/learnharness` issue #108 and pull request #703 is not decided.
