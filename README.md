<p align="center">
  <img src="docs/assets/banner.svg" alt="Research HQ — local-first developer tools" width="100%">
</p>

<p align="center">
  <strong>See your agents. Understand your workspace.</strong><br>
  Local-first observability for AI coding workflows, in VS Code and over SSH.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#live-hub">Live Hub</a> ·
  <a href="#oracle">ORACLE</a> ·
  <a href="#history">History</a> ·
  <a href="#uplink">Uplink</a> ·
  <a href="#agent-integrations">Agent integrations</a> ·
  <a href="docs/architecture.md">Architecture</a>
</p>

---

Running several coding agents at once should not mean losing track of where they work. Research HQ brings local session evidence, workspace activity and host resource telemetry into a single view. Its companion, Uplink, brings the same workspace awareness to an interactive terminal without requiring VS Code.

**No hosted dashboard, API key, account, subscription or telemetry service is required.** This is a monitor, not an agent orchestrator: it observes local activity without assigning tasks or executing agent commands.

## Live Hub

The central monitoring dashboard brings host health, recent agent activity and resource usage together. Expand an agent's card to see its 60-second CPU/RAM graphs, matching process groups and recent logged file activity. OpenCode's child roster and ChatGPT's explicitly reported actions have their own cards.

<p align="center">
  <img src="docs/assets/live-hub-v19.png" alt="Live Hub showing host health, agent resource charts, recent file events, OpenCode children and ChatGPT coordinator" width="640">
</p>

*Actual Live webview renderer with fictional telemetry. Codex, Claude and Grok show host process-group CPU/RAM estimates; OpenCode and ChatGPT show session or reported activity, not attributed resource usage.*

Live also includes expandable **24-hour resource analytics**, with color-coded CPU/RAM histories and observed peak summaries.

## ORACLE

Interactive project visualization inside Research HQ's VS Code panel. Expand a directory, inspect an individual file, follow a logged agent target, or zoom into the project-wide web.

![ORACLE live project map recording within an illustrative dashboard](docs/assets/oracle-live-composite.gif)

[View full-resolution still](docs/assets/oracle-live-composite.png)

*Real 15-second ORACLE map recording from a development session, composited into the existing illustrative dashboard. The surrounding indexed-file count, event counters and presence cards are demonstration data, not synchronized with the live recording.*

| View | What you can do |
| :--- | :--- |
| **Live** | Host CPU/RAM, supported agent process groups, recent logged activity and OpenCode child roster. |
| **Directory View** | Browse folders and files, search the index, paginate and zoom to 3×. |
| **Project Web** | Explore a bounded hierarchy, follow agents, pan, zoom to 10× and progressively spread dense labels. |
| **History** | Filter recorded events, inspect Git changes and browse recognized assignment records. |

### From project overview to individual files

ORACLE is more than an activity map: it is an interactive way to explore your codebase. Start with the entire project, then scroll to zoom into the areas where your agents are working. **Project Web supports up to 10× zoom**, with adaptive node spacing from 4× onward to help separate crowded file labels. Drag to pan, follow a selected agent, and click a file node to open it directly in VS Code.

Switch to Directory View for a closer look at a particular folder (up to 3× zoom), or search the complete eligible-file index to find a file even if it is outside the current graph's render budget. This makes it easier to move from understanding where work is happening to inspecting the exact files involved, without hunting through multiple agent terminals.

ORACLE indexes eligible files without the former 2,500-file cap. The interactive web deliberately renders at most 650 nodes; the searchable catalog and directory view retain the full eligible index. Folder edges describe filesystem hierarchy, not import dependencies.

## History

Review previously touched files and recorded actions without having to search through separate agent terminals. History collects recent logged reads, edits, tool results, reported coordinator actions and observed filesystem changes in a timestamped timeline. Select a supported agent to isolate its recorded activity, or use the **Files**, **Edits** and **Verification** filters to narrow the view. Click a recorded file to open it directly in VS Code.

<p align="center">
  <img src="docs/assets/history-v19.png" alt="History tab filtered to Codex, with timestamped file reads, edits and tool results" width="640">
</p>

*Actual History renderer with fictional Codex activity. History includes a bounded local journal (up to 2,500 retained events over seven days; up to 150 matching events displayed). Agent filters currently cover Codex, Claude, Grok and ChatGPT's reported actions. OpenCode activity is available in Live and ORACLE, not historical replay. Unattributed filesystem changes remain separate from agent evidence.*

## Uplink

A Braille/ANSI terminal atlas designed for local terminals and SSH sessions, including mobile terminal clients.

![Animated Uplink demonstration: terminal atlas, agent trails, heat, child sessions and zoom](docs/assets/uplink-demo.gif)

[View full-resolution still](docs/assets/uplink-demo.png)

*Uplink’s actual terminal renderer, using a fictional 284-file workspace and synthetic agent activity. The loop shows agent movement, trails, heat, child connections, file events, follow-agent zoom and layout switching.*

- 1×–10× zoom, directional pan, tap targets, file metadata inspector and agent follow.
- Hub, Classic and Constellation layouts; observed activity trails and optional heat.
- Independent, adaptive file scanning; no VS Code, daemon or separate server required.
- SSH authentication and network security are handled by your existing SSH setup.

## Agent integrations

| Agent | File or workspace presence | Verified child sessions | Host resources |
| :--- | :--- | :--- | :--- |
| Codex | Logged tools, supported literal command references | Supported metadata | Process group |
| Claude Code | Logged tools and targets | Supported metadata | Process group |
| Grok | Matched structured tool IDs | Not implemented | Process group |
| OpenCode | Read-only SQLite session/tool metadata | Explicit parent IDs, nested links | Not attributed |
| ChatGPT | Explicit coordinator-reported actions | Not implemented | Not attributed |

Session formats are implementation details of third-party tools and can change. Unknown or unsupported formats fail conservatively. A marker is a recent evidenced location, not a live cursor or proof that a process is currently running. Completed child sessions are removed from the recent-active roster; up to eight OpenCode children of a selected parent are shown.

## Quick start

**Platform:** Linux. Node.js 22+ recommended; Python 3.10+ with SQLite support for OpenCode telemetry and packaging. VS Code 1.85+ for the extension. Actual testing has been performed on Linux, not Windows or macOS.

From a checkout of this repository:

**1. Research HQ**

    python3 scripts/package.py
    code --install-extension dist/research-hq-0.19.0.vsix

Open a workspace in VS Code, reload the window if needed, and select **Research HQ** from the Activity Bar.

**2. Uplink**

    node uplink/uplink.js --project /path/to/project

Or install the independent launcher under your home directory:

    sh scripts/install-uplink.sh
    research-hq-uplink --project /path/to/project

The launcher does not overwrite an existing legacy headquarters-oracle installation. See [controls and configuration](docs/usage.md) for SSH, touch and coordinator reporting.

**3. Verify**

    python3 scripts/test.py

The suite runs with an isolated home directory and synthetic fixtures; it does not need your live agent sessions. It tests telemetry matching, exclusions, child relationships, large-file indexing, camera behavior, label geometry and terminal input.

## Privacy and accuracy

The monitor runs locally. It reads bounded portions of supported session logs and tool metadata, and reads file paths and filesystem metadata within the selected workspace. Some source log records can contain prompts, command arguments or output; parsers extract only supported evidence fields and do not expose raw conversations in the interface. The optional assignment parser extracts operation identifiers/status flags. OpenCode queries only projected session and tool fields using read-only SQLite. Process information is sampled from Linux procfs/sysfs.

Paths matching built-in private/credential patterns, dependency and generated directories, and out-of-workspace targets are excluded by the atlas. These filters are not a complete data-loss-prevention system. Local history contains paths, event metadata and resource summaries; treat it as sensitive. File creation/change/deletion events are not attributed to an agent merely because they occurred nearby in time.

See [privacy and telemetry](docs/privacy.md) for retention, local paths and limitations.

## Project structure

    shared/       Common telemetry and session adapters
    uplink/       Terminal atlas and controls
    media/        VS Code activity-bar icon
    docs/         Usage, architecture, privacy, demo captures
    scripts/      Packaging, installation, demo and test tooling

The extension entry point and its webview live at the repository root. Both editions use the same shared modules.

## Status

Current version: Research HQ 0.19.0 / Uplink 2.4.0. The original local version numbering is retained so existing installations are not downgraded. This is an independent community project, not an official product of any supported AI tool vendor.

Known limitations: the Project Web render budget is independent of the total index; high-zoom lanes can look less radial, especially in dense projects. Resource attribution is host-wide and approximate, and detached subprocess ancestry may be incomplete. No historical replay of all agent movement is provided. OpenCode support currently targets the observed session_v2 database schema. Terminal drag support depends on your client.

## License and credits

MIT. See [LICENSE](LICENSE).

Research HQ was created and iteratively refined with ChatGPT and real-world developer testing. Thanks to the developers of the agent tools that inspired the project. Their names are used to describe compatibility; no vendor endorsement is implied.
