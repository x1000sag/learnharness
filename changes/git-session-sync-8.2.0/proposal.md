# Proposal: Git commit and push of session chats and the knowledge graph

Feature 8.2.0. Stage: clarify.

## Why

Saved teaching and practice sessions and the knowledge graph exist only as local files under the learning-data directory. The LearnHarness application repository ignores `data/`, and nothing in the product commits those records or pushes them to a git repository.

The requested behavior is a git integration that commits the user's session data — chats and the knowledge graph — and pushes that commit to a repository. The packaged desktop, desktop dev, and the Android app from feature 8.1.0 share those learning records by committing and pushing them to a private GitHub repository the learner names. A plain Next server does not push. The app does not create that repository.

## What Changes

- The product commits stored chats, the graph ledger (`graph/nodes.jsonl` and `graph/chains.jsonl`), the other graph files, and `prompts/`, and pushes that commit to the private GitHub repository the learner names. Those are the only files in the commit. The commit does not include `jobs/`, `settings.json`, plugin data, `themes/`, `dictation/models/`, `debug/`, original imported note files, or plugin package files. The app does not create that repository. The push leaves the LearnHarness application repository's history unchanged.
- Push is required on the packaged desktop, desktop dev, and the Android app from feature 8.1.0. A plain Next server does not push. That is how the packaged desktop, desktop dev, and the Android app share learning records.
- The running app keeps reading and writing those records in the local learning-data stores. A push publishes a commit of records the server has already saved.
- Provider keys and subscription credential files stay out of that commit. They already live outside the chat and graph stores.
- The session markdown export (`GET /api/chats/:id/markdown`) stays a separate, user-facing rendering of one session.

A push runs in the background and does not block learning. It starts on a fixed interval, and only if the files the commit includes have changes. The interval is a setting. The default is 5 minutes, and the learner can change it in settings. On a background push, the product shows a failure and the conflict. It does not show a quiet success status, and it does not stay silent except for conflicts. Deleting a committed prompt file removes it in the next commit, the same as a deleted chat or graph record.

## Capabilities

### New Capabilities

- `git-session-push`: commit stored chats, the graph ledger, the other graph files, and prompts, and push that commit to the private GitHub repository the learner names, from the packaged desktop, desktop dev, and the Android app from feature 8.1.0. A plain Next server does not push. Jobs, settings, and plugin data stay out. Spec: `specs/git-session-push/spec.md`.

### Modified Capabilities

None. This repository has no existing spec library. Local chat and graph persistence, version refusal, and the session markdown export keep their current behavior.

## Impact

- **Storage.** Learning data is `LH_DATA_DIR` (packaged desktop: `userData/data`; development default: repo `data/`). Session chats are one `chats/<id>.json` per conversation (`ChatRecord`: native messages, optional plan, usage, side conversations, per-session model settings, image snapshots, schema version). The knowledge graph's stored propositions and chains are `graph/nodes.jsonl` and `graph/chains.jsonl`. Edges are derived on read and have no ledger. Credential files (`auth.json`, `chatgpt-credentials.json`, `github-copilot-credentials.json`, `xai-credentials.json`) stay beside `LH_AUTH_FILE`, outside that directory.
- **Code boundaries.** The records are owned by `src/store/` (chat and graph adapters) and composed by `src/server/`. `app/` is HTTP transport. `components/` projects saved records into the lesson, practice, and graph UI. `electron/` sets the desktop data directory. Feature 8.1.0 places an app and its server on the Android device. GitHub sync is part of the application core, not a plugin. The commit and push run in `src/server/`.
- **Plugins.** Optional capabilities that do not belong in core are plugins, and the plugin host is still under development. GitHub sync is not one of them.
- **Docs.** `docs/development.md` records the host flag and that the push interval is a General setting whose default is 5 minutes.

## Existing work

This behavior is not implemented on this repository's `main`. `x1000sag/learnharness` has no issue or pull request for it.

On `amosblomqvist/learnharness`, issue [#108](https://github.com/amosblomqvist/learnharness/issues/108) (open) and pull request [#703](https://github.com/amosblomqvist/learnharness/pull/703) (open, not merged) propose a broader desktop git sync, including pull, settings, jobs, and conflict UI. The maintainer has not answered the questions on #108. [CONTRIBUTING.md](../../CONTRIBUTING.md) says a board item is not agreement to implement a proposal. The public work board named there (`https://github.com/users/amosblomqvist/projects/2`) did not return its items from this environment. This change does not adopt #108 or #703.

## Clarifications

### Sharing Android and the desktop app

**Status:** decided

**Answer:** Android (8.1.0, on-device app and server) and the desktop app must share learning records by committing and pushing to GitHub.

Both apps commit the learner's saved learning records and push those commits to GitHub. Feature 8.1.0's Android server runs on the device. The repository they push to is decided under Remote. How a push authenticates is decided under Auth. Which files a commit includes is decided under What is committed. What happens when the remote has commits that are not local is decided under Conflict handling. That a push runs in the background and does not block learning is decided under When push happens. The default is decided under Optional and default. Which hosts push is decided under Hosts. Placement is decided under Core or plugin. The commit author is decided under Commit identity.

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

A local deletion of a chat, a graph record, or a committed prompt file is decided under Local deletion. The commit does not include `themes/`, `dictation/models/`, `debug/`, original imported note files, or community plugin package files outside plugin data. `graph/sources.json` is imported-notes bookkeeping, not the original note contents, and it stays one of the other graph files.

### Local deletion

**Status:** decided

**Answer:** A local deletion of a chat or graph record removes that file in the next commit. It does not remain in the repository. Deleting a committed prompt file removes it in the next commit, the same way.

### Conflict handling

**Status:** decided

**Answer:** If the remote has commits that are not local, stop and show the conflict. Do not pull them into local chats and the graph, and do not push over them.

### When push happens

**Status:** decided

**Answer:** Push happens in the background and does not block learning. Not after every save as a blocking step, and not only from a button. A background push starts on a fixed interval, and only if there are changes. The interval is a setting. The default is 5 minutes, and the learner can change it in settings. On a background push, show a failure and the conflict. Do not show a quiet success status, and do not stay silent except for conflicts.

### Optional and default

**Status:** decided

**Answer:** Sync is on by default once the learner has named the private repository and an SSH key is available. It is not off until the learner enables it.

### Hosts

**Status:** decided

**Answer:** Push is required on the packaged desktop, desktop dev, and the Android app from 8.1.0. A plain Next server does not push.

### Core or plugin

**Status:** decided

**Answer:** GitHub sync is part of the application core, not a plugin.

### Commit identity

**Status:** decided

**Answer:** The git commit author name and email are the learner's GitHub account. Not a fixed LearnHarness identity, and not a name the learner types separately.

### Upstream proposal

**Status:** decided

**Answer:** Do not wait for `amosblomqvist/learnharness` issue #108 or pull request #703. This change stays on its own path and does not adopt those proposals.
