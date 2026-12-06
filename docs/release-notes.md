# Research HQ 0.19.0

- Tabs reordered: Live → ORACLE → History.
- README consolidates resource analytics within Live and showcases the History timeline.
- No changes to telemetry, history retention or Uplink behavior.

# Initial release candidate

Research HQ 0.18.0 + Uplink 2.4.0.

- Shared local telemetry for Codex, Claude Code, Grok, OpenCode and explicit
  ChatGPT coordinator reports.
- Parent/child visualization, including OpenCode nested sessions.
- Full eligible-file indexing with separate render budgets.
- Desktop adaptive web spacing, 10× Project Web and 3× Directory View.
- Terminal 10× zoom, independent touch navigation, three layouts and inspector.
- Linux-focused reproducible tests, source-only installation and VSIX packaging.

The release candidate derives from locally tested baselines. Public GitHub
publication, a Marketplace listing, broader platform compatibility, and a
formal independent security review are not claimed.

## Candidate verification

The consolidated source passed 15 isolated test runs on Linux (Node.js 26,
Python 3.14), including the unit, webview simulation and terminal PTY suites.
The generated VSIX installed into temporary VS Code user/extension directories;
the Uplink installer and snapshot ran under a temporary HOME. The existing
working installations were not replaced. The demo assets were generated from
synthetic fixtures using the actual renderers. Pixel-level visual approval,
license/ownership review and CI execution on other runtime versions remain
release gates.
