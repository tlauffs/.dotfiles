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
  - `s` jump to a space, tab or agent (opens the `jump` mod — tmux's
    choose-tree key; added 2026-12-30)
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
- Switcher: `scripts/.local/bin/herdr-theme` — REMOVED by the user 2026-12-30
  (was: `herdr-theme <name>` applied via `app.theme:<name>`; bare invocation
  opened a rofi picker with seven ANSI dots per theme, listing the package's
  themes plus built-ins `graphite`, `ink`, `moss`, `paper`). If a switcher is
  wanted again, ask first — the deletion may be deliberate. Applying a theme
  still works via `herdr-app do "app.theme:catppuccin"`.
- The pick persists: Herdr stores it as a light/dark pair in
  `layouts/.state/<layout>.json` (app-managed, not stowed) and survives
  restarts. The theme picker overrides whatever the layout file says.
- Observed: panes occasionally tint toward the theme's accent color — that is
  the pane focus/attention veil, not a theme bug. Verified catppuccin renders
  uniform `#1e1e2e` pane chrome on the `main` layout.

## jump mod (installed 2026-12-30)

- Source: third-party `CodeyPacker/herdr-mods` (folder `jump/`) — a vimium-style
  "jump to" picker for spaces, tabs and agents, meant as a replacement for the
  built-in `picker` mod. Installed as `mods/jump/` (main.js, mod.json, kit/;
  RECIPE.md, README.md, previews and logos intentionally not copied, per
  AGENTS.md install rules). Stowed in package `herdr-app/`.
- Popup: top overlay, ~90% width/height, title "Jump to...". Sections: Spaces,
  Tabs (with per-tab program names), Agents (with status dots). Every row gets
  a letter badge (home row first, pairs when crowded); typing the letters jumps
  there and closes. `j`/`k` or arrows move, enter goes, esc clears/closes.
  `,` opens a settings panel (toggle/rebind each shortcut key); `shift-r` in
  the popup assigns a letter to the selected row.
- Letters can be pinned in `~/.config/herdr-app/hints.json` (the mod reads it
  via readTextFile and writes it when you use shift-r):
  `{"spaces": {"Logos": "l"}, "tabs": {"Code": "c"}, "spaceColor": "ansi3"}`.
  The file does not exist yet — letters are auto-assigned until you pin some.
- Disclosure (audited, all 15 files read): no network, no `exec`/`hc`. File
  access is limited to reading/writing `hints.json` above; its own settings go
  to app-localStorage/shared state. Runs: tab.select, space.select, agent.focus,
  tab.new, space.new, tab.rename, space.rename, and tab.close (confirmed —
  `x` in the popup closes the selected tab with no confirmation prompt).
- Key binding: the leader — `ctrl+b` then `s` in the tmux-prefix popup
  (tmux's choose-tree muscle memory; binding added 2026-12-30). No flat
  global binding: the mod's shipped `ctrl-shift-k` → `mod.open:jump` was NOT
  merged (that key is `mod.open:picker` here, left alone). Ad hoc:
  `herdr-app do "mod.open:jump"` (toggles). `h` in the prefix popup still
  opens the old `picker` (type-to-filter) — both go-to styles coexist.

## Copy mode (`mods/copy-mode/`) — tmux's `prefix+[`, ported

- Source: https://github.com/zamonia500/herdr-copy-mode (cloned to `/tmp`,
  recipe read, every file audited against its disclosure: runs `sh`, `hc`,
  `nvim`, `base64`, `tr`, `herdr-app`; reads the focused terminal's
  scrollback via `hc read`; writes the system clipboard via OSC 52; no
  network). Installed as-is: `copy-mode.sh`, `copy-mode.vim`, `main.js`,
  `mod.json`; `RECIPE.md` and `preview.png` excluded per install rules.
- Its `keys.json` was NOT merged: the suggested global `ctrl-shift-x` is
  already `pane.close` here (same treatment as the other two mods).
- Open with leader `[` (`ctrl+b`, then `[`) — tmux's `prefix+[` muscle
  memory. Ad hoc: `herdr-app do "mod.open:copy-mode"`.
- How it works: opens a "copy mode" tab running
  `sh -c copy-mode.sh <source-terminal> <source-tab>`. The script snapshots
  the focused terminal's scrollback (`hc read`) into a temp file, opens
  `nvim -R -S copy-mode.vim <snapshot>` (read-only, cursor at end).
  `q` = `:qa!`: the script deletes the snapshot and, detached, kills the
  copy terminal and re-selects the source tab. Visual-mode `y`/`Y` yanks
  write to the system clipboard via OSC 52.
- Two local fixes were needed for it to actually launch:
  1. `copy-mode.sh`: added an explicit `PATH` export. The app launches it
     via `sh -c` (non-interactive, no login PATH), so `hc` was not found
     without this.
  2. `bash/.bashrc` (outside this package): the `exec fish` handoff now
     checks `[ -z "$1" ]`. herdr wraps `terminal.open` commands as
     `bash -ic '…' cmd…`, and the unconditional exec replaced bash before
     the command ever started — copy-mode never launched (and every
     `terminal.open` with a command was broken). Bare `bash` still hands
     over to fish.
- Verified end-to-end 2026-12-30: `ctrl+b [` opens the snapshot tab, `q`
  closes it and returns to the source tab (tested by hand). The mod's
  cleanup kills `$HC_TERMINAL_ID`, verified to be the copy terminal's own
  id, never the source terminal. `herdr-app check mods/copy-mode` passes;
  its `mod.json` is a no-op overlay (`place: "none"`).
- Minor known quirk: `herdr-app do terminal.send_key --keys q` does not
  reliably trigger the mapping (physical `q` works fine); harmless in
  practice since copy mode is always driven from the keyboard.

## Auto Title (`mods/auto-title/`) — installer popup for tab auto-naming

- Source: https://github.com/kryptamine/herdr-auto-title, `mod/` folder
  (cloned to `/tmp`; recipe read, all six mod files audited: `main.js`,
  `service.js`, `mod.json`, `install.sh`, `install.cmd`, `install.ps1`).
  `RECIPE.md`/`preview.png` excluded per install rules.
- What it is: NOT the naming engine — an installer/updater popup for the
  standalone Go daemon `herdr-auto-title`, which renames tabs from the git
  branch, running process, or agent session topic (Claude Code/Codex/Pi/
  Grok/Hermes). No LLM; titles stay on the machine; manually renamed tabs
  keep your name.
- Disclosure (audited): network — `install.sh` curls the release binary +
  `SHA256SUMS` from GitHub releases (v0.27.0), and the service pings GitHub
  for newer releases; programs — popup `exec`s `sh` and the installed copy
  (`desktop status`/`desktop install`), `install.sh` runs `uname`, `curl`,
  `awk`, `sha256sum`, `chmod`, then the binary only after its checksum
  matches; files — staging under `appHome()/data/`, copy at
  `~/.local/share/herdr-auto-title/`, a systemd user service, and the daemon
  reads agent transcripts (`~/.claude`, `~/.codex`, `~/.pi`, …).
- Key: `cmd-alt-t` → `mod.open:auto-title`, merged into `global` (was free).
  No name clash, so no rename; `service.js` hard-codes
  `mods/auto-title/install.sh`, so the name must not change anyway. No
  layout changes (`place: "none"`).
- Setup notes: the recipe's `zsh -lic` wrapper note is macOS-only; on Linux
  it is `bash -ic`, which the `.bashrc` fish-guard fix (commit 8ac30851)
  already makes work. `showHere()` avoids remote spaces before opening the
  install tab (this machine has a remote `root` space).
- The install itself is a user action: open the popup (`cmd-alt-t` or
  `herdr-app do mod.open --name auto-title`), press **Install 0.27.0**; it
  downloads, checksum-verifies, and `desktop install`s, which sets up the
  systemd user service. Uninstall by hand: `<copy> desktop uninstall`.
- `herdr-app check mods/auto-title` passes 2026-12-30 (the `sh` exec WARN
  is the documented copy-locating probe in `service.js`).

## Not stowed (app-managed, do not symlink)

`settings.json`, `view.json`, `window.json`, `seen.json`, `shared.json`,
`installed.json`, `update-notes*`, `data/`, `frame/`, `layouts/`, `themes/`
(except the stowed `themes/catppuccin.json` symlink), `icons/`, `telemetry/`,
the shipped mods, and the generated `*.d.ts` files —
Herdr rewrites or atomically renames these, which would break symlinks.
