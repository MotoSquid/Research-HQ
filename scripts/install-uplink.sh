#!/bin/sh
set -eu
# Install an isolated copy; do not overwrite the legacy headquarters-oracle.
src=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
dest="$HOME/.local/share/research-hq-release/uplink-2.4"
bin="$HOME/.local/bin/research-hq-uplink"
command -v node >/dev/null
command -v python3 >/dev/null
if [ -e "$dest" ] || [ -e "$bin" ]; then
  printf '%s\n' 'Existing installation found. Remove or back it up before reinstalling.' >&2
  exit 1
fi
mkdir -p "$dest/shared" "$dest/uplink" "$(dirname "$bin")"
for f in core telemetry presence coordinator swarm codex-context opencode; do cp "$src/shared/$f.js" "$dest/shared/"; done
cp "$src/shared/opencode-read.py" "$dest/shared/"
for f in atlas hub inspect touch uplink; do cp "$src/uplink/$f.js" "$dest/uplink/"; done
cat > "$bin" <<'EOF'
#!/bin/sh
exec node "$HOME/.local/share/research-hq-release/uplink-2.4/uplink/uplink.js" "$@"
EOF
chmod 755 "$bin"
printf '%s\n' "Installed $bin" 'Ensure ~/.local/bin is on PATH. Run research-hq-uplink --project /path/to/project.'
