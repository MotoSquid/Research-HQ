#!/usr/bin/env python3
"""Run deterministic unit and PTY tests with an isolated home directory."""
import os, pathlib, subprocess, tempfile, sys
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='research-hq-test-') as home:
    env={**os.environ,'HOME':home,'XDG_DATA_HOME':str(pathlib.Path(home)/'data'),
         'CODEX_HOME':str(pathlib.Path(home)/'codex'),'CLAUDE_CONFIG_DIR':str(pathlib.Path(home)/'claude')}
    tests=[(root,'node',n) for n in ['oracle.test.js','layout.test.js','presence.test.js']]
    tests += [(root/'shared','node',n) for n in ['codex-context.test.js','swarm.test.js','opencode.test.js']]
    tests += [(root/'uplink','node',n) for n in ['test.js','density.test.js','hub.test.js','inspect.test.js','touch.test.js']]
    tests += [(root/'uplink','python3',n) for n in ['pty-test.py','touch-pty-test.py','inspect-pty-test.py']]
    for cwd,cmd,name in tests:
        print(f'\n{cwd.relative_to(root)}/{name}',flush=True)
        subprocess.run([cmd,name],cwd=cwd,env=env,check=True,timeout=60)
    subprocess.run(['python3','touch-pty-test.py','--touch-debug'],cwd=root/'uplink',env=env,check=True,timeout=60)
print('\nAll release tests passed.')
