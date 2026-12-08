# browser-deploy

Browser deployment of LearnHarness. The repository already serves the Next.js UI to a browser from `npm run dev` and `npm start`, on localhost, with an optional trusted-network host. The resolved part of this capability is a packaged server artifact for one owner and no login, with one record profile on that server and none of the desktop app's files. That artifact is an extra part of the release, and the desktop release stays unchanged. See [the proposal](../../proposal.md).

## ADDED Requirements

### Requirement: Packaged server artifact

The product SHALL provide browser deployment as a packaged server artifact that serves the LearnHarness UI to a browser. That deployment SHALL NOT be only a runbook for running the server from a checkout. It SHALL NOT be a hosted service. It SHALL NOT be an installable home-screen page.

#### Scenario: Packaged server artifact

- **WHEN** the browser deployment is produced
- **THEN** the result is a packaged server artifact that serves the LearnHarness UI to a browser

#### Scenario: Not documentation alone

- **WHEN** the browser deployment is produced
- **THEN** the result is a server artifact and not only documentation for running `npm run dev` or `npm start`

#### Scenario: Not a hosted service

- **WHEN** the browser deployment is produced
- **THEN** the result is not a service hosted for the person

#### Scenario: Not a home-screen page

- **WHEN** the browser deployment is produced
- **THEN** the result is not an installable home-screen page

### Requirement: One owner and no login

The packaged server artifact SHALL serve one owner's profile and SHALL NOT require a login, as today's browser server does. It SHALL NOT keep a separate profile per person. It SHALL NOT be a shared profile for a trusted network.

#### Scenario: No login for the one owner

- **WHEN** a person runs the packaged server artifact and opens it in a browser
- **THEN** the server does not ask for a login and the browser uses that one owner's profile

#### Scenario: No profile per person

- **WHEN** the packaged server artifact is running
- **THEN** it has one owner profile and does not create a profile for each person

#### Scenario: Not a trusted-network shared profile

- **WHEN** the packaged server artifact is running
- **THEN** it does not offer one shared profile to the people on a trusted network

### Requirement: One server profile, separate from the desktop app

The packaged server artifact SHALL keep its records in one profile on that server. The desktop app and that server SHALL NOT read the same files.

#### Scenario: One profile on the server

- **WHEN** the packaged server artifact stores the owner's records
- **THEN** those records are one profile on that server

#### Scenario: Desktop and browser do not share files

- **WHEN** the desktop app and the packaged server artifact each have records
- **THEN** they do not read the same files

### Requirement: Extra release artifact

The packaged server artifact SHALL be an additional artifact of the release. The desktop release SHALL stay unchanged. The packaged server artifact SHALL NOT replace the desktop release.

#### Scenario: Part of the release

- **WHEN** a release is produced
- **THEN** it includes the packaged server artifact along with the desktop release

#### Scenario: Desktop release unchanged

- **WHEN** a release includes the packaged server artifact
- **THEN** the desktop release is unchanged and the packaged server is an additional artifact
