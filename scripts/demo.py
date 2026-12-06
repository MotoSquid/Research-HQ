#!/usr/bin/env python3
"""Regenerate the README media with fictional, local renderer fixtures.

Documentation-only dependencies: Firefox, Pillow and fontconfig.
No live agent sessions or user workspace files are read.
"""
from pathlib import Path
import subprocess

root=Path(__file__).resolve().parents[1]
for script in ('oracle-motion.py','live-demo.py','uplink-demo.py'):
    subprocess.run(['python3',str(root/'scripts'/script)],check=True,timeout=120)
