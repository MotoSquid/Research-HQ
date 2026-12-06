# Usage

## VS Code

Build the VSIX with python3 scripts/package.py and install using the code CLI.
Open an actual workspace folder, then Research HQ from the Activity Bar.
The tabs are ordered Live, ORACLE, History. Live shows host and agent activity; ORACLE shows the filesystem atlas; History shows the retained local timeline.
The mode button names the destination view and the label states the current view.

- Directory View: 1–3×, folder selection, file open, search and pagination.
- Project Web: 1–10×, cursor-centered wheel zoom, drag to pan, Fit to restore.
- Follow: choose an agent to track its most recent mapped target.
- Trails, heat and pulses can be toggled. Pause freezes the map; Rescan rebuilds the catalog.
- Child markers require verified local session metadata and a valid mapped target.

## Uplink

Run node uplink/uplink.js --project /absolute/path. With no argument, the current
Git root (or current directory if not in Git) is selected. The home directory and
filesystem root are rejected. Use --snapshot for a single textual frame, --no-color
for plain output, --no-mouse to disable mouse tracking, or --touch-debug for input diagnostics.

Over an existing authenticated SSH connection, run the same command on the host.
Use a Unicode Braille-capable font, a terminal of at least 42 columns by 18 rows,
and SGR mouse forwarding for touch controls. Zoom controls sit above the map;
pan controls sit below it. If touch dragging is not forwarded, use the directional
buttons or arrow keys.

| Key | Action |
| --- | --- |
| + / - | Zoom |
| Arrows | Pan |
| F | Fit |
| W | Switch view |
| C | Cycle Hub / Classic / Constellation |
| T / M / B | Trails / heat / pulses |
| 1–5 | Follow Codex / Claude / Grok / ChatGPT / OpenCode |
| S | Toggle children |
| P | Pause |
| H / E | Health / event feed |
| Tap a node | Inspect metadata |
| I | Close inspector |
| Q | Quit |

## Local session locations

Codex uses CODEX_HOME or ~/.codex; Claude uses CLAUDE_CONFIG_DIR or ~/.claude;
Grok uses ~/.grok/sessions. OpenCode uses XDG_DATA_HOME/opencode/opencode.db
or ~/.local/share/opencode/opencode.db. The installed tool version must emit
a supported local schema.

ChatGPT presence is not automatically inferred. A coordinator can record an
actual completed local action with:

    node shared/coordinator.js /absolute/workspace edit /absolute/workspace/file.js

Allowed modes: edit, read, command, workspace. Use this only for actions actually
performed. Reports are self-reported metadata, not independently verified agent actions.

## Uninstall

Remove Research HQ via VS Code Extensions. For the optional Uplink install,
remove ~/.local/bin/research-hq-uplink and
~/.local/share/research-hq-release/uplink-2.4 after verifying those are the intended
installation paths. Local journals are not removed automatically.
