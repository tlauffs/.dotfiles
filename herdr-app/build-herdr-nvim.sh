#!/bin/sh
# Rebuilds the stowable single-file main.js bundles for herdr-nvim and
# herdr-nvim-header from herdr-app/vendor/herdr-nvim/.
#
# Why bundled: Herdr's module loader refuses relative imports (./lib.js) whose
# files are symlinks into .dotfiles, outside the mod's folder. Each mod ships
# here as one self-contained main.js + mod.json, symlinked by GNU Stow into
# real directories under ~/.config/herdr-app/mods/.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
src="$here/vendor/herdr-nvim"
out="$here/.config/herdr-app/mods"

for mod in herdr-nvim herdr-nvim-header; do
  mkdir -p "$out/$mod"
  cp "$src/$mod/mod.json" "$out/$mod/mod.json"
  npx -y esbuild "$src/$mod/main.js" \
    --bundle --format=esm --platform=neutral --target=es2022 \
    --external:gpui-kit --external:gpui-base --external:herdr --external:fs/promises \
    --outfile="$out/$mod/main.js" --log-level=warning
done
