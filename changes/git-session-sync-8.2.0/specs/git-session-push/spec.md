# git-session-push

## Purpose

Commit stored chats, the graph ledger (nodes and chains), the other graph files, and prompts, and push that commit to the private GitHub repository the learner names. Those are the only files in the commit. The commit does not include jobs, settings, plugin data, themes, dictation models, debug, original notes, or plugin package files. The app does not create that repository. Push is required on the packaged desktop, desktop dev, and the Android app from feature 8.1.0. A plain Next server does not push. GitHub sync is part of the application core, not a plugin. That is how the packaged desktop, desktop dev, and the Android app share those learning records. The push leaves the LearnHarness application repository's history unchanged.

A local deletion of a chat or graph record removes that file in the next commit. Deleting a committed prompt file removes it in the next commit, the same way. The file does not remain in the repository. If the remote has commits that are not local, the product stops and shows the conflict. It does not pull those commits into local chats and the graph, and it does not push over them. A session-data push is that commit and push. It runs in the background and does not block learning. It is not a blocking step after every save, and it is not only from a button. Sync is on by default once the learner has named the private repository and an SSH key is available. It is not off until the learner enables it. The git commit author name and email are the learner's GitHub account, not a fixed LearnHarness identity and not a name the learner types separately. The push authenticates with an SSH key on the machine that pushes. The app does not use GitHub OAuth or a personal access token for that push. A background push starts on a fixed interval, and only if there are changes to the files the commit includes. The interval is a setting. The default is 5 minutes, and the learner can change it in settings. On a background push, the product shows a failure and the conflict. It does not show a quiet success status, and it does not stay silent except for conflicts.

## ADDED Requirements

### Requirement: Push saved chats and knowledge-graph propositions and chains

The product SHALL commit stored chats, the graph ledger, the other graph files, and prompts, and SHALL push that commit to the private GitHub repository the learner names. Those SHALL be the only files in the commit. The product SHALL NOT create that repository. The commit SHALL NOT include jobs, settings, plugin data, themes, dictation models, debug, original notes, or plugin package files. A local deletion of a chat or graph record SHALL remove that file in the next commit, and the file SHALL NOT remain in the repository. Deleting a committed prompt file SHALL remove it in the next commit in the same way, and the file SHALL NOT remain in the repository. The push SHALL leave the LearnHarness application repository's history unchanged.

A saved chat record is the stored `chats/<id>.json` file: native messages, any plan, usage, side conversations, per-session model settings, image snapshots, and the schema version stamp. An absent session kind is a teaching session. A practice session is a chat record with kind `practice`. The session markdown export is a separate rendering and is not the committed record.

The graph ledger is the stored proposition lines (`graph/nodes.jsonl`) and the stored chain lines (`graph/chains.jsonl`). The other graph files are `graph/sessions.jsonl`, `graph/coverage.jsonl`, `graph/sources.json`, `graph/source-organization.json`, `graph/positions.json`, `graph/render-settings.json`, and `graph/format.json`. Prompts are the files under `prompts/`.

Jobs are `jobs/`. Settings are `settings.json`. Plugin data is `core-plugin-data/` and community `plugins/<id>/data/`. Themes are `themes/`. Dictation models are `dictation/models/`. Debug is `debug/`. Original notes are the original imported note files. `graph/sources.json` is imported-notes bookkeeping and remains one of the other graph files. Plugin package files are community plugin files under `plugins/<id>/` other than `plugins/<id>/data/`.

#### Scenario: Stored teaching session

- **WHEN** a teaching session is saved with messages, a plan, turn usage, a side conversation, per-session model settings, and an image snapshot, and a session-data push runs
- **THEN** the pushed commit includes that session's stored chat file with those contents and its schema version stamp

#### Scenario: Stored practice session

- **WHEN** a practice session is saved and a session-data push runs
- **THEN** the pushed commit includes that session's stored chat file

#### Scenario: Stored propositions and chains

- **WHEN** the graph store has saved proposition lines and chain lines, and a session-data push runs
- **THEN** the pushed commit includes those proposition lines and chain lines

#### Scenario: Other graph files

- **WHEN** the other graph files are saved and a session-data push runs
- **THEN** the pushed commit includes those files

#### Scenario: Prompt overrides

- **WHEN** prompt-override files are saved under `prompts/` and a session-data push runs
- **THEN** the pushed commit includes those files

#### Scenario: Jobs, settings, and plugin data stay out

- **WHEN** `jobs/`, `settings.json`, and plugin data are present on the machine and a session-data commit is created
- **THEN** the commit contains none of those files

#### Scenario: Themes, dictation models, debug, original notes, and plugin package files stay out

- **WHEN** themes, dictation models, debug, original imported note files, and plugin package files are present on the machine and a session-data commit is created
- **THEN** the commit contains none of those files

#### Scenario: Deleted chat file

- **WHEN** a stored chat file has been deleted locally and the next session-data commit is created
- **THEN** that commit removes the file and the file does not remain in the repository

#### Scenario: Deleted graph record file

- **WHEN** a graph record file has been deleted locally and the next session-data commit is created
- **THEN** that commit removes the file and the file does not remain in the repository

#### Scenario: Deleted prompt file

- **WHEN** a committed prompt file has been deleted locally and the next session-data commit is created
- **THEN** that commit removes the file and the file does not remain in the repository

#### Scenario: Push lands on the named private repository

- **WHEN** the learner has named a private GitHub repository and a session-data push runs
- **THEN** the commit is pushed to that repository and the LearnHarness application repository history is unchanged

#### Scenario: The app does not create the repository

- **WHEN** a session-data push runs
- **THEN** the product does not create a GitHub repository

### Requirement: Android and the desktop app share learning records on GitHub

The packaged desktop, desktop dev, and the Android app from feature 8.1.0 SHALL each commit the learner's saved learning records and push that commit to the private GitHub repository the learner names. That commit and push is how they share those records. A plain Next server SHALL NOT push. The product does not create that repository.

The records in that commit are only the stored chats, graph ledger, other graph files, and prompts required above.

#### Scenario: The packaged desktop pushes to GitHub

- **WHEN** the packaged desktop has saved learning records and a session-data push runs
- **THEN** that commit is pushed to the private GitHub repository the learner names

#### Scenario: Desktop dev pushes to GitHub

- **WHEN** desktop dev has saved learning records and a session-data push runs
- **THEN** that commit is pushed to the private GitHub repository the learner names

#### Scenario: The Android app pushes to GitHub

- **WHEN** the Android app from feature 8.1.0 has saved learning records and a session-data push runs
- **THEN** that commit is pushed to the private GitHub repository the learner names

#### Scenario: A plain Next server does not push

- **WHEN** a plain Next server has saved learning records
- **THEN** it does not push them

### Requirement: GitHub sync is application core

GitHub sync SHALL be part of the application core. It SHALL NOT be a plugin.

#### Scenario: Core behavior

- **WHEN** GitHub sync runs on the packaged desktop, desktop dev, or the Android app from feature 8.1.0
- **THEN** it runs as part of the application core

#### Scenario: Not a plugin

- **WHEN** GitHub sync runs
- **THEN** it is not a plugin

### Requirement: Stop when the remote has commits that are not local

When the remote has commits that are not local, the product SHALL stop and show the conflict. The product SHALL NOT pull those commits into local chats and the graph. The product SHALL NOT push over those commits.

#### Scenario: Stop and show the conflict

- **WHEN** the remote has commits that are not local
- **THEN** the product stops and shows the conflict

#### Scenario: Do not pull into local chats and the graph

- **WHEN** the remote has commits that are not local
- **THEN** those commits are not pulled into local chats and the graph

#### Scenario: Do not push over remote commits

- **WHEN** the remote has commits that are not local
- **THEN** the product does not push over those commits

### Requirement: Push runs in the background and does not block learning

A session-data push SHALL run in the background and SHALL NOT block learning. The product SHALL NOT push after every save as a blocking step. The product SHALL NOT push only from a button.

#### Scenario: Learning continues during a push

- **WHEN** a session-data push runs during teaching or practice
- **THEN** the push runs in the background and learning is not blocked

#### Scenario: A save does not wait on a push

- **WHEN** the server saves a chat or graph record
- **THEN** that save is not a blocking push

#### Scenario: A button is not the only push

- **WHEN** the learner has not used a button
- **THEN** a session-data push is not limited to that button

### Requirement: A background push starts on a fixed interval when there are changes

A background push SHALL start on a fixed interval, and only if there are changes to the files the commit includes. The interval SHALL be a setting. The default interval SHALL be 5 minutes. The learner SHALL be able to change the interval in settings.

#### Scenario: The interval elapses and there are changes

- **WHEN** the push interval elapses and the files the commit includes have changes
- **THEN** a background push starts

#### Scenario: The interval elapses and there are no changes

- **WHEN** the push interval elapses and the files the commit includes have no changes
- **THEN** a background push does not start

#### Scenario: The default interval is 5 minutes

- **WHEN** the learner has not changed the push interval
- **THEN** the interval is 5 minutes

#### Scenario: The learner changes the interval in settings

- **WHEN** the learner changes the push interval in settings
- **THEN** the background push uses that interval

### Requirement: A background push shows a failure and the conflict

On a background push, the product SHALL show a failure and SHALL show the conflict. The product SHALL NOT show a quiet success status. The product SHALL NOT stay silent except for conflicts.

#### Scenario: A failure is shown

- **WHEN** a background push fails
- **THEN** the product shows the failure

#### Scenario: The conflict is shown on a background push

- **WHEN** a background push finds that the remote has commits that are not local
- **THEN** the product shows the conflict

#### Scenario: No quiet success status

- **WHEN** a background push succeeds
- **THEN** the product does not show a success status and does not keep showing a failure for that push

#### Scenario: A failure is not silence

- **WHEN** a background push fails
- **THEN** the product does not stay silent

### Requirement: Sync is on by default once the repository is named and an SSH key is available

Once the learner has named the private GitHub repository and an SSH key is available on the machine, sync SHALL be on by default. The product SHALL NOT leave sync off until the learner enables it.

#### Scenario: On without a separate enable step

- **WHEN** the learner has named the private GitHub repository and an SSH key is available on the machine
- **THEN** sync is on and the learner has not had to enable it

### Requirement: Push authenticates with an SSH key on the machine

A session-data push SHALL authenticate with an SSH key on the machine that pushes. The app SHALL NOT use GitHub OAuth for that push. The app SHALL NOT use a personal access token for that push.

#### Scenario: SSH key on the pushing machine

- **WHEN** a session-data push runs
- **THEN** the push authenticates with an SSH key on that machine

#### Scenario: No GitHub OAuth in the app

- **WHEN** a session-data push runs
- **THEN** the app does not use GitHub OAuth for that push

#### Scenario: No personal access token

- **WHEN** a session-data push runs
- **THEN** the push does not use a personal access token

### Requirement: Commit author is the learner's GitHub account

The author name and email on a session-data commit SHALL be the learner's GitHub account. The author SHALL NOT be a fixed LearnHarness identity. The author SHALL NOT be a name the learner types separately.

#### Scenario: GitHub account author

- **WHEN** a session-data commit is created
- **THEN** its author name and email are the learner's GitHub account

#### Scenario: Not a fixed LearnHarness identity

- **WHEN** a session-data commit is created
- **THEN** the author is not a fixed LearnHarness identity

#### Scenario: Not a separately typed name

- **WHEN** a session-data commit is created
- **THEN** the author is not a name the learner types separately

### Requirement: Credential files stay out of the commit

The product SHALL leave provider keys and subscription credential files out of a session-data commit. Those files are `auth.json`, `chatgpt-credentials.json`, `github-copilot-credentials.json`, and `xai-credentials.json`, stored beside `LH_AUTH_FILE` and outside the chat and graph stores.

#### Scenario: Provider secrets are absent from the commit

- **WHEN** provider keys and subscription credentials are stored in those files and a session-data commit is created
- **THEN** the commit contains none of those files

### Requirement: Local records remain what the app reads and writes

The product SHALL keep reading and writing session chats and the knowledge graph from the local learning-data stores. A session-data push publishes records the server has already saved. A failed or refused push SHALL leave those local files as last saved.

#### Scenario: Accepted input is still saved locally

- **WHEN** the server accepts learner input for a teaching or practice turn
- **THEN** it saves that input in the local chat record before inference, including when no session-data push has succeeded

#### Scenario: A failed push leaves the local save in place

- **WHEN** chats and graph records have been saved locally and a session-data push then fails or is refused
- **THEN** those local files remain the saved records, and opening the session or the knowledge graph reads them
