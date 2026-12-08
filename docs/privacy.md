# Privacy and telemetry

Research HQ and Uplink operate locally and do not send telemetry to a hosted
service. They are designed for trusted local development environments.

## Data read

- File and directory names, file metadata, and filesystem change notifications
  within the selected workspace. The atlas does not read source file contents.
- Bounded session-log tails and structured tool records from supported tools.
  Source records may contain sensitive text. Parsers extract limited evidence
  fields; prompts, raw outputs and source changes are not displayed or stored
  as chat transcripts by HQ. Assignment identification may inspect message text.
- OpenCode session metadata, tool names/status and bounded literal target inputs
  via a read-only, query-only SQLite connection. No credential/account table is
  queried. Tool contents and responses are not selected.
- Linux process metadata and available system sensors; this is host-wide.
- Optional assignment status files and Git status.

## Data retained

The VS Code extension writes workspace-keyed JSON journals under its own
globalStorage directory. Event history is bounded to 2,500 entries over seven
days, ORACLE history to 500 events, and resource samples to approximately 24 hours.
Workspace paths and timestamps in these records can be sensitive. Multiple windows
using the same workspace can overwrite journal snapshots. Uplink maintains its
observations in memory for the current session.

Legacy coordinator reports from versions before 0.20.0 may remain as JSONL under
~/.local/share/research-hq/coordinator-events. They contain paths and timestamps.
The current release no longer reads these reports or displays their legacy history entries. Existing journals are not explicitly deleted by the upgrade. Delete old report files only after reviewing their contents and retention needs. Neither edition requires a network listener.

## Limits of exclusion

Built-in filters hide common private paths, credentials, dependency/build folders,
and sensitive filename patterns; symlinks are excluded from atlas scanning.
Mapped targets are checked for workspace containment. These are conservative
heuristics, not a sandbox or security boundary. Arbitrary sensitive filenames
can still appear. Use a dedicated project root, and review captures before sharing.
File scans are not atomic snapshots. Unreadable paths and concurrent changes can
affect completeness; a failed scan should not be treated as authoritative.

Agent status is evidence-based and recent, not a guarantee of current liveness.
Shell references do not prove an edit, and unrecognized tool formats remain unknown.
