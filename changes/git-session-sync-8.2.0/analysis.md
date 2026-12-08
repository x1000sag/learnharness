# Analysis: Git commit and push of session records

Feature 8.2.0. Stage: analyze.

## Result

ready for implementation

## Requirements

Each requirement in `specs/git-session-push/spec.md` has scenarios and a task that names verification.

| Requirement | Task |
| --- | --- |
| Push saved chats and knowledge-graph propositions and chains | Commit pathspec, deletions, and exclusions |
| Android and the desktop app share learning records on GitHub | Host flag on packaged Electron and desktop dev; plain Next left unset |
| GitHub sync is application core | Server service exported from the server barrel, not a plugin |
| Stop when the remote has commits that are not local | Fetch without merging; no force-push |
| Push runs in the background and does not block learning | Saves and turns do not await the attempt |
| A background push starts on a fixed interval when there are changes | Scheduler waits the settings interval and starts only when the approved paths differ |
| A background push shows a failure and the conflict | Recorded failure and conflict, no success status |
| Sync is on by default once the repository is named and an SSH key is available | No enable control; the scheduler runs when the host flag, repository name, and SSH key are present |
| Push authenticates with an SSH key on the machine | `BatchMode` SSH, no OAuth, no personal access token |
| Commit author is the learner's GitHub account | SSH login and `<id>+<login>@users.noreply.github.com` |
| Credential files stay out of the commit | Named credential files are outside the pathspec |
| Local records remain what the app reads and writes | A refused attempt leaves the saved files in place |

## Design

The design matches the spec. The service lives in `src/server/`, uses system git and the machine SSH key, and commits only the approved paths. The scheduler waits `general.pushIntervalMinutes`, defaults to 5, and skips an interval when those paths have no changes. A background push shows a failure and the conflict and does not show a success status. The tasks stay on those decisions. They do not add a pull, a force-push, an enable switch, a plugin, or an Android application.

## Verification

Every task names its check. The service tests use a temporary data directory, a local bare remote, and injected git and SSH outcomes. The last task runs `npm test`, `npm run typecheck`, and `npm run lint`.

## Residual note

`proposal.md` still marks one clarification unresolved: whether this change waits for, follows, or stays independent of `amosblomqvist/learnharness` issue #108 and pull request #703. The spec does not require either. Existing work already says this change does not adopt them. No task waits on them. That leftover does not change the approved behavior and does not block these tasks.
