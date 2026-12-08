# Tasks: Git commit and push of session records

Feature 8.2.0. Stage: task.

Carry these out in order. Do not add a plugin, a pull, a force-push, or an enable switch. The spec and design do not say which event starts a background attempt. These tasks do not choose a save, a wait, quit, or an idle server.

- [ ] Add `src/server/session-sync.ts` and export it from `src/server/index.ts`. The service runs only when `LH_SESSION_SYNC=1`. `instrumentation.ts` may construct it on the Node server and does not run an attempt inside a request. `src/core/` and `src/agent/` do not import it. Git and SSH go through an injected command runner. Verification: `tests/session-sync.test.ts` shows no commit or push when the flag is unset, and a push when it is set; `npm run lint` confirms the import boundaries.

- [ ] Set `LH_SESSION_SYNC=1` on the packaged Next child in `electron/main.cjs` `startServer`, and on the Next process in the `desktop:dev` script. Leave `npm run dev` and `npm start` unset. Do not add an Android application. Verification: a test or a source assertion reads those two call sites and the two scripts; `tests/session-sync.test.ts` covers the flag.

- [ ] Store the learner's `owner/name` in `LH_DATA_DIR/session-sync.json` through one write route under `app/api/`, imported from `@/src/server`. A core control in `components/` submits that pair. The push URL is `git@github.com:owner/name.git`. The service does not create a GitHub repository and does not use an HTTPS remote. The named file is not staged. Verification: `tests/session-sync.test.ts` stores the pair, builds the SSH URL, and shows the file absent from the commit.

- [ ] Before a push, refuse a repository that unauthenticated `GET https://api.github.com/repos/owner/name` returns, and require `git ls-remote` over SSH to succeed. Push to the remote's default branch from `HEAD`. Verification: `tests/session-sync.test.ts` injects HTTP 200 and stops; injects 404 plus a successful `ls-remote` and continues; injects a failed `ls-remote` and stops. The push ref is the injected `HEAD`.

- [ ] Resolve the author from SSH `Hi <login>!` and unauthenticated `GET https://api.github.com/users/<login>`. Pass `user.name=<login>` and `user.email=<id>+<login>@users.noreply.github.com` on the commit. If SSH does not authenticate or the id is missing, skip the commit. Use `BatchMode` SSH. Do not start GitHub OAuth or send a personal access token. Verification: `tests/session-sync.test.ts` asserts the two `git -c` values, and a missing login or id leaves no commit.

- [ ] Commit only `chats/`, `graph/nodes.jsonl`, `graph/chains.jsonl`, `graph/sessions.jsonl`, `graph/coverage.jsonl`, `graph/sources.json`, `graph/source-organization.json`, `graph/positions.json`, `graph/render-settings.json`, `graph/format.json`, and `prompts/`. Git runs with `-C` and `GIT_DIR` under `LH_DATA_DIR`. Remove a committed chat, graph, or prompt path that no longer exists locally. Do not stage `jobs/`, `settings.json`, `core-plugin-data/`, `plugins/<id>/data/`, `themes/`, `dictation/models/`, `debug/`, original imported note files, or other files under `plugins/<id>/`. Do not stage `auth.json`, `chatgpt-credentials.json`, `github-copilot-credentials.json`, or `xai-credentials.json`. Do not commit the session markdown export. Verification: `tests/session-sync.test.ts` against a temporary data directory and a local bare remote asserts the pathspec, the three deletions, and the absent paths. The application repository `HEAD` is unchanged.

- [ ] On an attempt, `git fetch` may update remote-tracking refs and must not merge, reset, or check out. If the remote branch has commits that are not local, stop, record the conflict, and do not push. Otherwise push with a fast-forward push. Verification: `tests/session-sync.test.ts` uses a remote that is ahead and asserts the work tree is unchanged and no push runs; a remote that is not ahead is pushed without `--force`.

- [ ] Keep chat, graph, and prompt writes as they are. An attempt is not awaited by those writes or by turn admission. A failed or refused attempt does not rewrite the saved files. There is no enable control and no button that is the only way an attempt runs. Do not add a save hook, timer, quit hook, or idle wait. Verification: `tests/session-sync.test.ts` shows a save returning without the attempt, and the saved file unchanged after a refused push. A search of the new server module finds no scheduler and no enable switch.

- [ ] Record a failure and a conflict on `session-sync.json`. One read route under `app/api/` returns them. `components/` shows a failure and shows the conflict, and shows no success status. A successful attempt clears the recorded failure and does not record a success status. The conflict stays while the remote is ahead. Neither display pulls or pushes over remote commits. Verification: `tests/session-sync.test.ts` covers the recorded states, and a render test shows the failure, shows the conflict, and renders nothing for success.

- [ ] Document `LH_SESSION_SYNC` in the configuration table in `docs/development.md`: packaged desktop and desktop dev set it, a plain Next server does not, and the Android on-device server sets it when that host exists. Verification: the table names the flag and those hosts.

- [ ] Run `npm test`, `npm run typecheck`, and `npm run lint`. Verification: all three exit 0.
