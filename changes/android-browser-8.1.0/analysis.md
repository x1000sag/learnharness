# Analysis

Compared [proposal.md](proposal.md), [specs/android/spec.md](specs/android/spec.md), [design.md](design.md), and [tasks.md](tasks.md).

## Result

ready for implementation

No stage to re-enter.

## Requirements, scenarios, and tasks

Every added requirement has scenarios. Every scenario has at least one task, and that task names its verification.

| Requirement | Scenarios | Tasks |
| --- | --- | --- |
| On-device Android application | LearnHarness runs on the device. Not a remote client. Not an Android browser. | 1 names the in-app loopback view and the absence of a remote server address. 2 runs the server on the device. 9 is the installed package. 10 documents it. |
| Server on the same device | Server is on the device. | 2 starts `server.js` on that device at `127.0.0.1` with `LH_DATA_DIR` and `LH_AUTH_FILE` in application-private storage. 10 documents it. |
| Records in both places through feature 8.2.0 | Both places use the GitHub sync. This change does not sync. | 8 keeps records in the device profile and adds no GitHub client. 10 states that feature 8.2.0 is the sync. |
| Supported activities | Required activities work on the device. Dictation is not required. | 3 teaching, practice, knowledge graph, and settings. 4 local files. 5 demos. 6 plugins. 7 dictation is omitted from the Android payload. |
| Sideloaded package | Install by sideload. Not Google Play. | 9 builds the signed arm64 APK and leaves the desktop release files without a Play target. 10 documents sideload. |

Task 11 names `npm run typecheck`, `npm test`, and `npm run lint`, and checks that the desktop server launch stays on loopback.

## Design matches the spec

The design keeps the approved behavior. The application is a host in `android/` that runs the existing server on the device and shows the existing UI in an application-owned view. It is not a remote client and not the system browser. Teaching, practice, the graph, settings, local files, demos, and plugins stay on that server and UI. Dictation is left out of the Android payload. Sync stays feature 8.2.0. Distribution is a sideloaded arm64 APK, and `electron-builder.yml` stays the desktop release.

The arm64 ABI, the loopback bind, and the application-private data directory are the accepted design. They still satisfy the spec's sideload, on-device server, and on-device application scenarios.

## Scope

The tasks stay inside the approved spec and design. Browser deployment has no spec and no task. The task list includes no Google Play listing, no remote server, no GitHub client, no desktop installer change, and no native rewrite of the lesson UI. The canvas and resvg arm64 packages in task 2 are the PDF and SVG path the design already uses. The install note in task 10 is the user-facing record of behavior the spec already states.

## Notes that do not change the result

Feature 8.2.0 is a named dependency. Task 8 verifies that this change does not sync. Shipping 8.1.0 does not itself make a record appear on the other machine. That split is the requirement, the design, and the task.

Task 4 stops if the existing file tools cannot read a learner file from the directories the Android process can see. Task 5 stops if the host cannot produce the `BROWSER_SERVICE_CDP` handshake. Both stops are already in the design. They keep the requirements in force. They are not a missing task or a change to approved behavior.

The proposal's Impact section points at the design and does not yet name `tasks.md`. The behavior in What changes matches the spec. That sentence does not block implementation.
