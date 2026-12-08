# git-session-push

## Purpose

Commit the learner's saved session chats and the saved knowledge-graph propositions and chains, and push that commit to a git repository of those session records. The push leaves the LearnHarness application repository's history unchanged.

A session-data push is that commit and push. This spec does not say when a push starts. The proposal's Clarifications list that, and the other undecided behavior.

Stored chat records and `graph/nodes.jsonl` and `graph/chains.jsonl` are required content. This spec neither requires nor excludes the other learning-data files named in the proposal until that question is answered.

## ADDED Requirements

### Requirement: Push saved chats and knowledge-graph propositions and chains

The product SHALL commit the learner's saved session chat records and the saved knowledge-graph proposition and chain records, and SHALL push that commit to a git repository of those session records. The push SHALL leave the LearnHarness application repository's history unchanged.

A saved chat record is the stored `chats/<id>.json` file: native messages, any plan, usage, side conversations, per-session model settings, image snapshots, and the schema version stamp. An absent session kind is a teaching session. A practice session is a chat record with kind `practice`. The session markdown export is a separate rendering and is not the committed record.

The committed knowledge-graph records are the stored proposition lines (`graph/nodes.jsonl`) and the stored chain lines (`graph/chains.jsonl`).

#### Scenario: Stored teaching session

- **WHEN** a teaching session is saved with messages, a plan, turn usage, a side conversation, per-session model settings, and an image snapshot, and a session-data push runs
- **THEN** the pushed commit includes that session's stored chat file with those contents and its schema version stamp

#### Scenario: Stored practice session

- **WHEN** a practice session is saved and a session-data push runs
- **THEN** the pushed commit includes that session's stored chat file

#### Scenario: Stored propositions and chains

- **WHEN** the graph store has saved proposition lines and chain lines, and a session-data push runs
- **THEN** the pushed commit includes those proposition lines and chain lines

#### Scenario: Application repository stays unchanged

- **WHEN** a session-data push runs
- **THEN** the session-data repository contains the new commit and the LearnHarness application repository history is unchanged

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
