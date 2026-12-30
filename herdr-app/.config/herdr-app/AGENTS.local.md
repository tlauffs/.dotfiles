# AGENTS.local.md — personal notes for this Herdr app install

Lasting personal notes only; Herdr never overwrites this file.

## tmux-prefix mod (installed 2026-07-17)

- Source: official `herdrdev` mod from `github.com/herdrdev/herdr-layout-examples`
  (folder `tmux-prefix/`). Installed here as `mods/tmux-prefix/` (main.js +
  mod.json + jsconfig.json; RECIPE.md and preview.png intentionally not copied,
  per AGENTS.md install rules). Generated `gpui-kit.d.ts` is left out of the
  repo — the app regenerates it.
- `keys.json` bindings (merged, no conflicts with defaults):
  - `global.ctrl-b` and `terminal.ctrl-b` → `mod.open:tmux-prefix`
  - `mod:tmux-prefix.ctrl-b` → `tmux-prefix.send-prefix` (literal ^B pass-through)
- Behavior: Ctrl+B opens a popup ("waiting for a key", no timeout) that captures
  the next raw key. Mirrors ~/.tmux.conf on top of the mod's tmux defaults
  (customized 2026-07-17 in main.js):
  - `o`/`%` split right · `p`/`"` split down · `q`/`x` close pane · `c` new tab
  - `h` go to a tab, space or agent (opens the `picker` mod — tmux's
    choose-session equivalent)
  - `H`/`J`/`K`/`L` resize pane left/down/up/right, repeatable, 40 px per
    press (≈ tmux's 5 cells) — the app equivalent of tmux's `bind -r`
  - `j`/`k`/`l` + arrows focus pane (repeatable) · `z` zoom · `d` minimize
  - `n` next tab · `1–9,0` select tab (0=10) · `?` all bindings · Esc cancel
  - Dropped from mod defaults: `p` as previous tab and `J`/`K` as space
    next/prev (both now split/resize, per tmux.conf). Fallbacks that still
    cover them: prev/next tab = ctrl-pageup/down, ctrl-shift-tab, alt-[/];
    space prev/next = ctrl-shift-pageup/down; focus left = alt-h, left arrow.
  After a repeatable action there is 500 ms to repeat without re-pressing Ctrl+B.
  - Popup look (changed 2026-12-30): slim strip by default — one muted line at
    the top edge (`mod.json`: at top, offset 4, width 340, no fixed height so
    it auto-sizes; `?` expands the full binding list and the popup grows with
    it). Hot-reload dismisses an open popup, so edit-then-reopen to see changes.
- Trade-off (accepted): Ctrl+B no longer reaches terminal programs — shell loses
  readline backward-char; tmux-in-terminal is gone anyway (tmux abandoned).
  `Ctrl+B Ctrl+B` still sends a literal ^B through.
- Disclosure (from the mod's RECIPE.md): the mod runs `hc` to send literal keys
  to the terminal (pass-through + repeat replay). No network access; it reads no
  files outside its own folder.
- Customization points: `BINDINGS` array and `REPEAT_MS` at the top of
  `mods/tmux-prefix/main.js`. Applied 2026-07-17: tmux-personal `o`/`p`
  splits, `q` close, `H/J/K/L` resize (repeatable), `h` picker (the recipe's
  claim that this build has no pane-resize is outdated — `pane.resize`
  exists: direction/pane/px).
  Deferred: workmux `g`/`G` (tmux-popup-specific); `r` reload (no app
  equivalent — mods and keys.json apply live); bare `C-hjkl` pane nav
  (can't mirror: would eat terminal input; prefix hjkl/arrows + alt-hjkl
  cover it).
- Stowed (2026-07-17) as dotfiles package `herdr-app/`: holds `keys.json`,
  `AGENTS.local.md`, and `mods/tmux-prefix/` (main.js, mod.json, jsconfig.json);
  `~/.config/herdr-app/...` are now symlinks into the repo. The generated
  `gpui-kit.d.ts` is app-written and gitignored (repo `.gitignore` has a rule
  for app-generated files under stowed mod dirs).
- IMPORTANT (observed 2026-07-17): Herdr regenerates `keys.json` with defaults
  **if the file is missing** — deleting it made the app rewrite defaults within
  seconds, losing the merge. An *edited* file is treated as yours and never
  rewritten. Keep the file present (symlink is fine); never delete-then-stow it —
  use `stow --adopt` or keep the symlink in place.

## Themes (catppuccin added 2026-12-30)

- `themes/catppuccin.json` (stowed, package `herdr-app/`): Catppuccin Mocha
  mapped to the base16 convention the terminal themes use (`themes/*.sh`,
  see `templates/kitty/.config/kitty/kitty.conf.tpl`): fg BASE05, bg BASE00,
  selection BASE02, cursor BASE05, brights ending in BASE07.
- Switcher: `scripts/.local/bin/herdr-theme` (stowed, package `scripts/`).
  `herdr-theme <name>` applies it via `app.theme:<name>`; bare `herdr-theme`
  opens a rofi dmenu picker with seven ANSI dots per theme — same shape as
  hyprland's `change_theme_rofi.sh`. Lists the package's themes plus the
  built-in presets `graphite`, `ink`, `moss`, `paper`.
- The pick persists: Herdr stores it as a light/dark pair in
  `layouts/.state/<layout>.json` (app-managed, not stowed) and survives
  restarts. The theme picker overrides whatever the layout file says.
- Observed: panes occasionally tint toward the theme's accent color — that is
  the pane focus/attention veil, not a theme bug. Verified catppuccin renders
  uniform `#1e1e2e` pane chrome on the `main` layout.

## Not stowed (app-managed, do not symlink)

`settings.json`, `view.json`, `window.json`, `seen.json`, `shared.json`,
`installed.json`, `update-notes*`, `data/`, `frame/`, `layouts/`, `themes/`
(except the stowed `themes/catppuccin.json` symlink), `icons/`, `telemetry/`,
the shipped mods, and the generated `*.d.ts` files —
Herdr rewrites or atomically renames these, which would break symlinks.
