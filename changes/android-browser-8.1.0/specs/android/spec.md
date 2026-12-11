# android

An Android application that runs LearnHarness on the device. Browser deployment is not part of this capability. See [the proposal](../../proposal.md).

## ADDED Requirements

### Requirement: On-device Android application

The product SHALL provide an Android application that runs LearnHarness on the Android device itself. That application SHALL NOT be a client of a LearnHarness server on another machine. It SHALL NOT be the existing UI opened in an Android browser.

#### Scenario: LearnHarness runs on the device

- **WHEN** a person opens the installed Android application
- **THEN** LearnHarness runs on that Android device

#### Scenario: Not a remote client

- **WHEN** the Android application is in use
- **THEN** it does not use a LearnHarness server on another machine

#### Scenario: Not an Android browser

- **WHEN** a person uses LearnHarness on Android
- **THEN** they are using the Android application and not the existing UI in an Android browser

### Requirement: Server on the same device

The LearnHarness server for the Android application SHALL run on the same Android device as the application.

#### Scenario: Server is on the device

- **WHEN** the Android application runs
- **THEN** its LearnHarness server is running on that same device

### Requirement: Records in both places through feature 8.2.0

Records from the Android application and records from the desktop application SHALL show up in both places. The shared store SHALL be GitHub. That sync SHALL be feature 8.2.0. This change SHALL NOT implement that sync.

#### Scenario: Both places use the GitHub sync

- **WHEN** an Android record or a desktop record must show up in the other place
- **THEN** feature 8.2.0's GitHub sync is what shows it there

#### Scenario: This change does not sync

- **WHEN** this change is delivered
- **THEN** it does not itself sync records between Android and the desktop through GitHub

### Requirement: Supported activities

The Android application SHALL support teaching, practice, the knowledge graph, settings, local files, demos, and plugins. Dictation SHALL NOT be required.

#### Scenario: Required activities work on the device

- **WHEN** a person uses teaching, practice, the knowledge graph, settings, local files, demos, or plugins in the Android application
- **THEN** that activity works on the Android device

#### Scenario: Dictation is not required

- **WHEN** the Android application is delivered
- **THEN** dictation is not required to work

### Requirement: Sideloaded package

The Android application SHALL be distributed as a sideloaded package. It SHALL NOT be distributed on Google Play. It SHALL NOT be distributed both as a sideload and on Google Play.

#### Scenario: Install by sideload

- **WHEN** a person installs the Android application
- **THEN** they install a sideloaded package

#### Scenario: Not Google Play

- **WHEN** the Android application is distributed
- **THEN** it is not offered on Google Play
