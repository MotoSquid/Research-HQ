# Architecture

Research HQ uses two local presentation surfaces and one common telemetry layer.

    Local agent logs / OpenCode SQLite / coordinator reports
                         |
                  Shared adapters
                         |
          scoped and filtered session evidence
                  /                  \
       VS Code extension           Uplink CLI
       file events + index         metadata scan + diff
                  \                  /
             ORACLE hierarchy + presence

The extension host owns filesystem and local session access, and sends bounded
event histories plus the eligible file catalog to a webview. The webview computes
a hierarchy and draws up to 650 nodes. At close zoom, a deterministic label-lane
layout spreads existing nodes while preserving hierarchy links and a nearby
camera anchor. Directory View uses pagination independently.

Uplink scans metadata and compares complete catalogs when available. It
suppresses create/delete claims on partial scans. Its graph budget is adaptive
and at most 350 nodes; the Braille canvas and label hit regions are rendered
separately. Scans are paced according to their runtime, not animation frames.

The shared adapters interpret explicit tool results, pending calls and verified
child identifiers where supported. Unrecognized commands are not executed or
replayed. Filesystem events remain separate from agent activity. Resource
sampling reads host process ancestry and sysfs sensors; it does not measure
remote inference.

Tests use isolated fixtures and terminal pseudo-TTYs. The webview geometry test
is a DOM stub, not a pixel-perfect browser regression suite.
