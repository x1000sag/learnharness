# Design: Git commit and push of session records

Feature 8.2.0. Stage: plan.

This design implements the approved requirements in `specs/git-session-push/spec.md`. It does not add behavior the spec leaves open.

## Approach

GitHub sync is a server-owned background operation in the application core. It uses the system `git` binary and the machine's SSH client. The git working tree is the learning-data directory (`LH_DATA_DIR`), never the LearnHarness application repository.

One attempt reads the files the server has already saved, commits the approved paths, and pushes that commit to the private GitHub repository the learner named. The attempt is not awaited by a save or by a teaching or practice turn. A failed or refused attempt does not rewrite those local files.

## Where the code lives

| Boundary | Role |
| --- | --- |
| `src/server/` | The sync service: host gate, background attempt, git commands, conflict state, author identity. Wired from the composition root. `instrumentation.ts` may start the service on the Node server; it does not run the attempt inside a request. |
| `src/store/` | Unchanged owners of chat, graph, and prompt files. The sync service reads the paths those adapters already write. It does not become a second writer of chat or graph contents. |
| `app/` | One read for the failure and the conflict, and one write for the repository name the learner submits. Transport only. |
| `components/` | Shows the failure and the conflict. Does not show a success status. Records the repository name the learner submits. |
| `electron/main.cjs` | The packaged server spawn sets the host flag beside the existing `LH_DESKTOP_SERVER` environment. |
| `package.json` `desktop:dev` | The Next process in that script receives the same host flag. Plain `npm run dev` and `npm start` do not. |
| Android 8.1.0 on-device server | When that host starts its server, it sets the same flag. This design does not build the Android application. |

`src/core/` stays free of git and filesystem IO. `src/agent/` does not import the sync service. No plugin manifest, plugin backend, or `plugins/` package performs the sync.

## Host gate

The service starts only when `LH_SESSION_SYNC=1`.

- Packaged desktop: `startServer` in `electron/main.cjs` sets it on the Next child.
- Desktop dev: the `desktop:dev` script sets it on `npm run dev`. `LH_DEV_URL` stays on the Electron process, where it already is; that variable is not visible to Next, so it is not the gate.
- Android: the on-device server process sets it.
- Plain `npm run dev` and `npm start` leave it unset. Those processes do not commit or push.

## Repository the learner names

The learner submits `owner/name` for an existing private GitHub repository. The server stores that pair in `LH_DATA_DIR/session-sync.json`. That file is not part of the commit.

The push URL is `git@github.com:owner/name.git`. The service does not create a GitHub repository and does not use an HTTPS remote.

Before the first push, the service checks both of these, and stops without pushing when either fails:

- Unauthenticated `GET https://api.github.com/repos/owner/name` does not return the repository. A public repository returns 200. A private repository returns 404 to an unauthenticated request.
- `git ls-remote` over SSH succeeds, which means the key can see the repository.

The push ref is that repository's default branch, read from the remote `HEAD`. The service does not choose a fixed branch name.

## One background attempt

When sync is on, a scheduler in the server starts an attempt on a fixed interval, off the request path. The wait is the learner's push-interval setting. An absent setting is 5 minutes. A chat save, graph write, and prompt write return when the local file write returns. Turn admission and inference do not wait on git. When the interval elapses, the attempt runs only if the approved paths differ from the last commit, including a deletion and including files that exist before the first commit. An interval with no such difference does not commit or push. The scheduler reads the setting at the start of each wait.

An attempt, in order:

1. Resolve the author from the GitHub account, as below. If that identity is not available, skip the commit. Do not substitute another name or email.
2. Ask the remote whether it has commits that are not in the local branch. `git fetch` may update remote-tracking refs. It must not merge, reset, or check out into the work tree.
3. If the remote is ahead, stop. Record the conflict. Do not pull, merge, or push.
4. Otherwise stage only the approved paths, commit, and push with a normal fast-forward push. Do not force-push.

Sync is on when the host flag is set, `session-sync.json` names the repository, and `ssh -o BatchMode=yes -T git@github.com` authenticates. There is no enable control the learner must turn on. There is no button that is the only way an attempt runs.

## Commit contents

Git commands run with `-C` set to `LH_DATA_DIR` and `GIT_DIR` set to `LH_DATA_DIR/.git`.

The index update names paths explicitly:

- `chats/`
- `graph/nodes.jsonl`, `graph/chains.jsonl`, `graph/sessions.jsonl`, `graph/coverage.jsonl`, `graph/sources.json`, `graph/source-organization.json`, `graph/positions.json`, `graph/render-settings.json`, `graph/format.json`
- `prompts/`

For `chats/`, those graph files, and `prompts/`, a path that was committed and no longer exists locally is removed from the index in that commit, so the file does not remain in the repository.

`jobs/`, `settings.json`, `core-plugin-data/`, and `plugins/<id>/data/` are not staged. `themes/`, `dictation/models/`, `debug/`, original imported note files, and community plugin package files under `plugins/<id>/` other than `plugins/<id>/data/` are not staged. `graph/sources.json` stays in the graph pathspec. `auth.json` and the subscription credential files live outside `LH_DATA_DIR` and are not staged. The session markdown export is not a committed file. `session-sync.json` is not staged.

The application repository is not the git directory of any of these commands, so its history does not gain this commit.

## Conflict

A conflict means the remote branch contains commits that are not in the local branch. The server records that fact in `session-sync.json`. Further attempts stop at the same check until the remote is no longer ahead. This design does not add a merge. The shown conflict has no control that pulls those commits into local chats or graph files and no control that pushes over them.

## What a background push shows

On a background push the server records a failure and a conflict in `session-sync.json`. The browser shows those two. It does not show a success status. A successful attempt clears a recorded failure and does not record a success status. A failed attempt leaves the failure visible, so the product is not silent except for the conflict. The conflict stays visible while the remote is ahead.

## Authentication and author

Push authentication is the machine SSH key through the system `ssh` client. `BatchMode` is on, so SSH cannot prompt. The service does not start GitHub OAuth and does not send a personal access token.

The GitHub login is the account name in SSH's `Hi <login>!` response from `git@github.com`. The author name on the commit is that login. The author email is `<id>+<login>@users.noreply.github.com`, where `<id>` is the numeric id from unauthenticated `GET https://api.github.com/users/<login>`. Each commit passes that name and email with `git -c user.name` and `git -c user.email`, so the process does not use a LearnHarness identity from `package.json` or a name from git config.

If SSH does not authenticate, or the user API does not return an id, the attempt does not commit.

## Push interval

The interval is `general.pushIntervalMinutes` in `settings.json`. The factory value is 5. The General settings section writes it through the existing `PUT /api/settings/general` section write. A missing value, or a value that is not a positive number of minutes, drops to 5, which is the settings sanitizer's rule for an invalid known field. The field is not staged. Changing it does not by itself count as a change to the committed files.

## Risks

- After a conflict, sync stays stopped. The approved behavior does not include a way to combine the two histories.
- `desktop:dev` and plain `npm run dev` are the same Next command today. The flag has to be set only on the `desktop:dev` invocation.
- The Android server is not in this tree. It pushes only if that host sets `LH_SESSION_SYNC=1` and the device has `git` and `ssh`.
- GitHub's account email in this design is the noreply address built from the public user id. It is not a profile email, which would require a token.
- A private-repository check that uses an unauthenticated API 404 also matches a missing repository. `git ls-remote` is what distinguishes a private repository the key can see from a missing one.
- `git fetch` must not be `git pull`. A pull would change local chats and graph files.

## Verification

App tests under `tests/` drive the service with a temporary learning-data directory, a local bare remote, and injected git/SSH outcomes. They do not use a network or a real GitHub account. Assertions cover the approved pathspec, deletion of a chat file, a graph file, and a committed prompt file, refusal to stage jobs, settings, plugin data, themes, dictation models, debug, original notes, and plugin package files, a remote that is ahead, a push that is not awaited by a save, the host flag, the author passed to git, a shown failure, a shown conflict, the absence of a success status, a 5-minute default interval, a learner-changed interval, and no attempt when the approved paths have no changes. `npm test` is the app check. `npm run typecheck` and `npm run lint` cover the new server module.
