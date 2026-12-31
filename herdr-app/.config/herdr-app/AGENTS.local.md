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
  - `h` and `s` open `better-picker` (the Telescope-style switcher; `s` is
    tmux's choose-tree muscle memory)
  - `b` toggle the sidebar (`layout.toggle {id: "sidebar"}`; no tmux.conf
    equivalent — added 2026-12-30; same action as the global `ctrl-shift-b`)
  - `w` worktree hub (opens the `wt` mod — lists the focused repo's
    checkouts, opens the built-in worktree dialogs for new/open/remove,
    plus `git worktree prune`; added 2026-12-30 — the workmux `g` slot
    moved to `w` once `g` went to the changes panel)
  - `g` REMOVED 2026-12-31 at the person's request when adding herdr-nvim
    (it used to toggle the `changes` panel via `togglePanel("changes")`, in
    the same `panel`/`panel-body` that herdr-nvim drives; `togglePanel`/`find`
    helpers and `layout` import removed with it). Changes is still on the tab
    bar's `Changes` button (`workspace.panels` = `["changes"]`), or via
    `layout.select {stack:"panel-body", child:"changes"}` + `layout.show {id:"panel"}`.
  - `H`/`J`/`K`/`L` resize pane left/down/up/right, repeatable, 40 px per
    press (≈ tmux's 5 cells) — the app equivalent of tmux's `bind -r`
  - `j`/`k`/`l` + arrows focus pane (repeatable) · `z` zoom · `d` minimize
  - `n` next tab · `1–9,0` select tab (0=10) · `?` all bindings · Esc cancel
  - Dropped from mod defaults: `p` as previous tab and `J`/`K` as space
    next/prev (both now split/resize, per tmux.conf). Fallbacks that still
    cover them: prev/next tab = ctrl-pageup/down, ctrl-shift-tab, alt-[/];
    space prev/next = ctrl-shift-pageup/down; focus left = alt-h, left arrow.
  After a repeatable action there is 500 ms to repeat without re-pressing Ctrl+B.
  - Popup look (changed 2026-12-30, quieted the same day): slim strip by default —
    one line at the top edge (`mod.json`: at top, offset 4, width 340, `frame:
    "none"` so Herdr draws no border/rounded corners/shadow/background; the mod
    paints its own popover-colored fill and its own `.rounded(8)` corners, so the
    popup stays rounded without Herdr's chrome). Quiet styling so fast Ctrl+B
    pane/tab switching barely registers it: muted ink for the status line, `dim`
    for the hint, 11 px text, padding 4, 60% opacity (`?` expands the full binding list
    at full opacity, 12 px, and the popup grows with it). Hot-reload dismisses
    an open popup, so edit-then-reopen to see changes.
- Trade-off (accepted): Ctrl+B no longer reaches terminal programs — shell loses
  readline backward-char; tmux-in-terminal is gone anyway (tmux abandoned).
  `Ctrl+B Ctrl+B` still sends a literal ^B through.
- Disclosure (from the mod's RECIPE.md): the mod runs `hc` to send literal keys
  to the terminal (pass-through + repeat replay). No network access; it reads no
  files outside its own folder.
- Customization points: `BINDINGS` array and `REPEAT_MS` at the top of
  `mods/tmux-prefix/main.js`. Applied 2026-07-17: tmux-personal `o`/`p`
  splits, `q` close, `H/J/K/L` resize (repeatable), `h`/`s` better-picker (the recipe's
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

## better-picker mod (redesigned 2026-12-31; renamed from `jump` to `better-picker` so mod.open:key and gallery folder do not collide with third-party jump)

- Live source of truth: stowed from this dotfiles repo at
  `herdr-app/.config/herdr-app/mods/better-picker/{main.js,mod.json}`, linked via
  `~/.config/herdr-app/mods/better-picker` → `../../../.dotfiles/herdr-app/.config/herdr-app/mods/better-picker`
  (same GNU Stow relative symlink layout as `wt`/`tmux-prefix`). Works on any
  machine with just this dotfiles repo stowed — no dependency on `~/Projects`.
  Publish mirror: `~/Projects/herdr-mods/better-picker/` (herdr.dev recipe repo) holds
  `main.js`/`mod.json` plus `RECIPE.md`, `preview.png`, `preview-agents.png` and root
  `keys.json`. Edit in `.dotfiles` first, then mirror to `herdr-mods` with:
  `cp ~/.dotfiles/herdr-app/.config/herdr-app/mods/better-picker/{main.js,mod.json} ~/Projects/herdr-mods/better-picker/mods/better-picker/`
  (and update `RECIPE.md`/`preview.png` there if behavior or look changed).
  The old third-party stowed upstream jump (`CodeyPacker/herdr-mods`,
  vimium letter hints, `hints.json`, settings panel) was removed from
  `herdr-app/.config/herdr-app/mods/jump` and retired 2026-12-31. The shipped
  `picker` mod remains installed but is no longer bound to any key.
- Telescope-style popup (`mods/better-picker/mod.json`, `place: none`, overlay popup
  at top offset 28, 92% × 86%, `frame: none`; mod paints its own `rounded(12)`
  panel sized by `panelSize()` capped at 1600×1100 inside a centered
  `size_full()` wrapper, `shadow_2xl()` elevation, subtle `t.border` outer
  border). One unified `t.background` surface everywhere (prompt, list,
  preview, footer — separated only by `t.border` hairlines; no mixed surface
  grays and no boxed prompt input). Inline prompt/search at top (52 px) with
  outlined `Spaces | Agents` switch on right, result list left, preview right
  (42%, 320–700 px), key hints footer (34 px).
  Arrow keys move/wrap, typing fuzzy-filters with multi-token scoring across
  spaces, worktrees, tabs, agents, programs, branches, folders and machines;
  Enter jumps, Esc closes, ctrl+p toggles pin, ctrl+d closes the selected
  tab/agent's tab (stays open). Single digit 1–9 with empty prompt jumps to
  that pin slot.
- `Ctrl+R` renames **inline** in the picker (stays open; repo rows show a
  note): space rows edit space name, tab rows edit tab name, agent rows edit
  their tab (`^r rename tab` in Agents footer). Current name is pre-filled
  with cursor at the end (not selected, so typing appends). `Enter` or `Tab`
  saves (empty resets to Herdr default), `Ctrl+R` again cancels without
  closing, clicking outside cancels without jumping (150ms guard). Herdr
  popups close on `Escape` at host level so `Esc` still closes the picker
  (footer notes this). Focus handoff back to prompt input is deferred
  (`cx.timer.after(16)`) to avoid keystroke leakage on keydown.
- Two modes via `Tab` inside the picker or clickable `Spaces N | Agents N`
  segmented switch at top right (defaults to Spaces; `openOverlay` `props:
  { mode: "agents" }` opens straight in Agents mode; `props.select` sets
  initial row key;
  `Tab` keeps prompt focused and keeps current query; a red dot on Agents
  warns when agents have status `blocked` / need you). Agents mode is a
  priority-sorted agent dashboard (`Needs you`, `Done`, `Working`, `Idle`
  non-selectable headers using Herdr's `blocked > done > working > idle`
  rank, pinned then recent `seq` inside a section) showing status glyph,
  title, `space › tab · program`, remote machine chip and time-in-state
  (`since`) with live terminal preview; typing in Agents mode searches
  agents only. Footer shows `⇥ agents`/`⇥ spaces` and `↵ focus` in Agents
  mode. `^p` is mode-aware: Spaces mode uses jump slot pins in `jump.json`
  (with `1–9` empty-prompt slot jumps), while Agents mode toggles Herdr's
  native `terminal.pin` agent pin (shown as a small pin icon, sorted first
  inside its status section, no separate Pinned section) and digits type
  into the filter.
- Empty prompt shows Pinned (digit slots 1–9), Recent (latest 6, excluding
  pins), Spaces (full tree: when any space is remote, non-selectable
  non-folding machine label/divider headers `This computer` and `<machine>`
  with monitor/server icon and connection dot group the spaces first; arrow
  keys skip them. Otherwise no machine headers. Repo groups unfolded by
  default; spaces shown as 9px colored dots (branch icon on non-main
  worktrees, quiet text-only `main`/`worktree` labels, lone spaces untagged),
  tabs nested under each space, agents nested under their tab; hierarchy
  shown by subtle vertical indent-guide hairlines (1px `t.foreground` at 14%
  alpha so they stay subtle over hover/selection, `gap(0)` list, `depth` guide
  slots) rather than ASCII tree connectors; pins/recents do not remove tree
  rows, and no action/create rows anywhere in browse or search — creation
  uses ctrl-shift-n / ctrl-shift-t / ctrl-shift-p palette). Space rows
  with tabs have a chevron to fold their tabs/agents without jumping; `←`/`→`
  collapse/expand the selected repo or space row with an empty prompt (Enter
  toggles repo rows, jumps on space rows); fold state is per open session. Search results are flat score-ranked rows (no machine headers) covering
  all spaces, tabs and agents: label then adjacent brighter path/
  breadcrumb (`sub`), with an accent server-icon machine chip on remote
  rows.
- Preview shows metadata plus a bottom-anchored text snapshot of the chosen
  space/tab/agent terminal (`terminalRows` 96 rows, `hc read --lines 96`
  fallback), filling the full-height preview pane; refreshed live every
  300 ms while open (fallback reads throttled to 700 ms, no live terminal
  embed).
- Pins and recents persist in `~/.config/herdr-app/jump.json` (new schema:
  `{pins:[{slot,key,kind,label}],recents:[...]}`; not the old `hints.json`).
  Pins keep their slot; recents keep latest 12, show first 6. Store writes
  are serialized/retried and awaited before jump closes the popup.
- Bindings: global `ctrl-shift-k` → `mod.open:better-picker` (replaces picker), leader
  `ctrl+b` then `h` or `s` → `mod.open:better-picker` (both entries in
  `mods/tmux-prefix/main.js`). Ad hoc `herdr-app do mod.open --name jump`.
- Disclosure: no network. Runs `git rev-parse --path-format=absolute
  --git-common-dir --show-toplevel` per space (live pane cwd, fallback space
  folder; on that space's machine, 8s timeout), `hc machine ls --json`,
  `hc read`, and Herdr's `terminalRows`. Reads/writes `jump.json` in Herdr app home and updates
  Herdr's shared `space.colors` via `setShared`; uses shipped
  `workspace-chrome` SVGs. Check
  passes (`herdr-app check mods/better-picker`; no warnings).
- Publish recipe assets in `~/Projects/herdr-mods`: `jump/RECIPE.md`,
  `better-picker/keys.json`, `better-picker/preview.png`, `better-picker/preview-agents.png`,
  `better-picker/mods/better-picker/{main.js,mod.json}` (`main.js`/`mod.json` mirror
  the stowed dotfiles copies byte-for-byte). Store file stays `jump.json` in app home.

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

## herdr-nvim mod (installed 2026-12-31, stowed from `.dotfiles`)

- Source: https://github.com/ChmaraX/herdr-nvim (app part `herdr-app/`,
  version v1.4.0). `RECIPE.md` and `preview.png` left out per AGENTS.md.
  Unlike upstream's self-updating generation install, the two mods live in
  this dotfiles repo and are **stowed** (the person asked for this explicitly).
- Keys (`keys.json`, stowed, `global`):
  - `alt-e` → `mod.open:herdr-nvim` (open/close the tab's nvim pane + 300px
    Files tree together; closing parks nvim with `terminal.park`, so next
    open restores it in ~30 ms with buffers/cursor/LSPs kept)
  - `alt-o` → `herdr-nvim.pick` (picker: files the agent read/edited, git
    changes, fuzzy search of repo; opens in tab's nvim)
  - `alt-shift-e` → `herdr-nvim.reveal` (jump into the tree on nvim's file)
  - **Why not upstream's Linux `cmd-e`/`cmd-o`/`cmd-shift-e`:** on Linux Herdr
    maps `cmd` to `platform` = **Super** (not Ctrl). On this Hyprland box
    `Super+O` is bound to `layoutmsg orientationcycle` (never reaches Herdr)
    and `Super+Shift+E` is Hyprland's `exit` bind (logs out the whole desktop
    session!). All three `alt-*` keys are free in Herdr's `keys.json`, in
    `hyprctl binds` (Hyprland has only SUPER and SUPER+SHIFT binds), and in fish.
- Layout (`layouts/main-copy.json`, app-managed, NOT stowed):
  - Shipped `main` can't be edited, so upstream's installer cloned it to
    `main-copy` (`cloned_from: {name: "main"}`) and switched to it. `main`
    itself is untouched; `ctrl-shift-l` or `herdr-app do layout.switch --name main`
    switches back (switching to `main` removes herdr-nvim's slot/float so nvim
    won't pair there).
  - Patches in `main-copy`: `files` child of `panel-body` stack has
    `content.mod = "herdr-nvim"` (old `files` content in `props.replaces`,
    `id` still `"files"`), a 0×0 floating controller block
    `herdr-nvim-sync` (`props.role = "sync"`), and `panel` width `300`.
    Uninstall/restore of the layout slot alone: put `props.replaces` back into
    `files.content`, remove `herdr-nvim-sync` from `floating` and drop `props`.
  - Pane headers stay `sheet-pane` (Herdr 0.1.21's `main` uses `sheet-pane`
    with `program_background: true`, not `pane`; upstream's layout patcher only
    replaces `mod: "pane"`). So `herdr-nvim-header` mod is installed/stowed
    and `check`-clean but **not referenced by `main-copy`** (so headers don't
    show the Preview/Source pill; images still preview automatically when
    opened from the tree). Markdown preview swap is the mod command
    `herdr-nvim.swap:<rawTabId>:<percent-encoded-abs-path>` (and `...:<rawTabId>:`
    with empty file = Source back to nvim — handled in `sync.js` `startSwap`).
  - The tab bar's Files button was already off (`shared.json`
    `workspace.panels: ["changes"]`) — `alt-e` toggles the pair directly
    without needing a tab-bar Files button. Switching `panel-body` to
    `changes` leaves nvim open; if nvim is open and the panel gets hidden while
    `changes` was active, herdr-nvim's `sync-rule.js` `followTab` may re-show
    Files on a later tab/nvim transition (that's what removing leader `g` avoided).
- Stow shape (IMPORTANT — do not fold these two mod dirs):
  - Herdr's module loader rejects relative imports (`./lib.js`) whose files
    are symlinks resolving outside the mod's folder ("resolves outside the
    application directory .../mods/herdr-nvim"). So each stowed mod ships as
    ONE self-contained bundled `main.js` + `mod.json` (+ `bin/herdr-nvim`
    shell launcher in `herdr-nvim`), with no relative imports (only
    `gpui-kit`, `gpui-base`, `herdr`, `fs/promises`).
  - Upstream sources are kept in `herdr-app/vendor/herdr-nvim/` (`herdr-nvim/`
    = all upstream `.js` + `mod.json`; `herdr-nvim-header/pane-base.js` is this
    Herdr version's shipped `mods/pane/main.js`, as upstream's installer does).
    Rebuild the two committed bundles with `herdr-app/build-herdr-nvim.sh`
    (uses `npx -y esbuild`, cache only — no node_modules in repo). Bundles are
    committed so plain `stow` needs no build step.
  - Live `~/.config/herdr-app/mods/herdr-nvim` and `herdr-nvim-header` are
    **real directories** whose files (`main.js`, `mod.json`, `bin/herdr-nvim`)
    are symlinks into `.dotfiles` — stowed with `stow --no-folding herdr-app`
    after pre-creating real dirs `mods/herdr-nvim`, `mods/herdr-nvim/bin`,
    `mods/herdr-nvim-header`. Reason: the preview caches images/mermaid PNGs
    via `fs/promises` (`writeFile`/`mkdir`) into `mods/herdr-nvim/.cache`,
    and Herdr's `fs` is a `cap-std` sandbox rooted at `appHome` (writes outside
    `~/.config/herdr-app` are rejected). Real `.cache` dir stays in appHome;
    `image("mods/herdr-nvim/.cache/...")` resolves normally. `.cache` would
    only touch `.dotfiles` if the mod dir were a folded symlink — keep it real.
    On a fresh machine, pre-create those three real dirs and run
    `stow --no-folding herdr-app` before opening Herdr.
  - `mods/herdr-nvim/bin/herdr-nvim` is our small `sh` wrapper (mode 0755):
    picks the newest runtime dir `~/.local/share/herdr-nvim/app/*/`, execs its
    `bin/herdr-nvim --app-home <appHome> --app-bin ~/.local/bin/herdr-app "$@"`
    after `unset HERDR_NVIM_PLUGIN_ROOT` and setting PATH (mirrors upstream's
    compiled launcher). Used by mod `exec()`, `HERDR_NVIM_SELF` callbacks from
    nvim Lua, and `herdr-nvim open --tab <tab> <file>:<line>` from other mods.
  - Intentionally NO `.herdr-nvim` mark file and NO `gen/` in the stowed mod
    dirs: upstream `app-install` / `--uninstall` sees them as `Foreign` and
    refuses to touch them rather than rewriting `main.js` into a generation
    pointer inside `.dotfiles`.
- Runtime binary (NOT in dotfiles, NOT stowed):
  - `~/.local/share/herdr-nvim/app/<stamp>/` holds `bin/herdr-nvim` (~40 MB
    Rust ELF, `herdr-nvim 1.4.0`), `lua/herdr-nvim/`, `plugin/`, `runtime-stamp`.
    Installed once via upstream release bundle `install.sh --app` (GitHub
    release tarball SHA-256 checked by the script; Neovim 0.13.0 already at
    `/usr/sbin/nvim` satisfied 0.10+, nothing extra downloaded for nvim).
  - `~/.config/herdr-nvim/config.toml` (optional, doesn't exist yet; defaults
    apply): `[app] tree = "native"` (default) or `"nvim"`, `[app] tree_key`
    (default `<leader>e`, `""` disables), `[sidebar] nvim_bin`, `[sidebar]
    position = "bottom"`. Note `tree = "nvim"` hides the tab bar's Files
    button (`workspace.panels`) and makes `alt-e` toggle nvim alone.
  - **Upgrade runtime + mod JS** — do NOT re-run upstream `install.sh --app`
    against this home: it rewrites `keys.json` via `rename` (which would replace
    our stow symlink with a plain file and merge `cmd-*` keys!) and refuses
    `Foreign` mod dirs. Instead:
    1. Download `herdr-nvim-app-x86_64-unknown-linux-gnu.tar.gz` and `.sha256`
       from the new GitHub release, verify SHA-256, extract to a temp dir
       (extracted top folder `herdr-nvim-app-x86_64-unknown-linux-gnu`, `$B`).
    2. Put the runtime into `~/.local/share/herdr-nvim/app/<stamp>/` exactly like
       upstream `RuntimeStore::put` (runtime contains ONLY `bin/herdr-nvim` —
       not the launcher — plus `lua/` and `plugin/` and `runtime-stamp`):
       copy `$B/bin/herdr-nvim` (chmod 755), `$B/lua/`, `$B/plugin/` into a temp
       staging dir `S`, then compute `<stamp>` (first 16 hex of sha256 over
       sorted `"<file-sha256>  <relpath>\n"` lines for every file under `bin`,
       `lua`, `plugin`), write `<stamp>\n` to `S/runtime-stamp`, and move `S`
       to `~/.local/share/herdr-nvim/app/<stamp>/`. The stowed wrapper's
       `ls -dt .../app/*/` picks the newest folder automatically.
    3. Copy `$B` repo's `herdr-app/mods/herdr-nvim/*.js` + `mod.json` into
       `herdr-app/vendor/herdr-nvim/herdr-nvim/` (get `herdr-app/mods` from the
       git tag — release bundle's `herdr-app/mods/` is the same JS) and
       `herdr-nvim-header`'s `main.js`/`mod.json`/`path.js` (plus fresh
       `~/.config/herdr-app/mods/pane/main.js` as `pane-base.js`) into
       `herdr-app/vendor/herdr-nvim/herdr-nvim-header/`, run
       `herdr-app/build-herdr-nvim.sh`, then `herdr-app check` both mods.
    4. Old `<stamp>` folders can be removed once no parked/running herdr-nvim
       nvim uses them (`ps -ef | grep herdr-nvim/app/<stamp>`); live nvims keep
       their old runtime until reopened.
- Uninstall (manual, since we stow and patched layout ourselves):
  1. Close tabs' nvims or run `herdr-app do herdr-nvim.uninstall` while mods
     still load (`herdr-nvim` sync controller handles `.uninstall`), or kill
     daemon sockets (`herdr-nvim daemons` / `hc ls`).
  2. In `~/.config/herdr-app`: remove the two `alt-*`/`alt-shift-e` entries
     from `.dotfiles` `keys.json` (live `keys.json` never had `cmd-*`).
  3. Restore `layouts/main-copy.json` `files` slot + remove `herdr-nvim-sync`
     float (or delete `main-copy.json` and `layout.switch {name:"main"}`).
  4. `cd ~/.dotfiles && stow -D herdr-app` (or remove just the two stow link
     sets), delete `herdr-app/.config/herdr-app/mods/herdr-nvim*` and
     `herdr-app/vendor/herdr-nvim/` and `herdr-app/build-herdr-nvim.sh`,
     `rmdir` the empty live mod dirs, remove `~/.local/share/herdr-nvim/` and
     `~/.local/state/herdr-nvim/` if no nvim still uses them.
- Nvim keymaps inside herdr-nvim's nvim:
  - `<leader>e` is LEFT ALONE by `app.lua` `tree_key_plan` because our nvim maps
    `<leader>e` to `vim.diagnostic.open_float` (not a known explorer), so
    `<leader>e` still opens diagnostics (welcome card lists `<leader>e` from
    config default regardless — cosmetic mismatch only). Inside the tree
    panel itself `?` lists tree keys.
  - Comments/refs to agent: `<leader>ac` (line/visual comment), `al` (list),
    `as` (paste to agent), `aS` (send+submit), `ai` (insert `path:line`).
    Heads-up: our nvim maps `<leader>a` to harpoon-add, so in herdr-nvim's nvim
    `<leader>a` becomes a prefix and waits `timeoutlen` before firing (and
    `<leader>ac` etc. trigger herdr-nvim). User's own `nvim` in plain terminals
    does NOT load this plugin (`setup()` is only injected by herdr-nvim's daemon).
- Disclosure / behavior:
  - Network: the mod JS makes NO network requests; only the one-time/upgrade
    download of the runtime release fetches from GitHub (mermaid is drawn
    locally by the Rust binary's `merman`, not mermaid.ink).
  - Runs programs: `herdr-nvim` binary (via `bin/herdr-nvim` wrapper), `nvim`
    (headless daemon per tab + `nvim --remote-ui` pane), `git` (`status
    --porcelain`, `rev-parse --show-toplevel`), `hc` / `herdr-app` (via runtime),
    `xdg-open` (`o` open with system app). File ops (new/rename/copy/move/delete)
    go through the tab's nvim (`fs` command; Snacks rename/trash if present;
    confirms anything outside the tab folder or symlink targets outside it).
  - Reads files outside mod folder: tab repo listing/git status, `keys.json`,
    `~/.config/herdr-nvim/config.toml`, current nvim file state file in
    `~/.local/state/herdr-nvim/app-current/`, and for `alt-o` agent session
    logs (Claude `~/.claude/projects/...` sessions, Codex rollout logs, pi
    resume command from herdr-core `terminals.json`), plus `cat` staging of
    images into `.cache` (`app-preview --stage`). Writes preview cache in
    `mods/herdr-nvim/.cache` (newest 40 unpinned kept) and shared state keys
    `herdr-nvim.*` in Herdr's `shared.json`.
  - Lifecycle: closing a tab or space stops its nvim daemon and LSP servers
    (`herdr-nvim-watch` core terminal follows `herdr-app` doc changes via
    `hc events` and reaps orphaned daemons) — unsaved buffers in herdr-nvim's
    nvim are LOST on tab close. `alt-e` close parks instead (keeps running).
    Remote spaces have no tree (nvim-only / unsupported).
  - `herdr-app check` passes for both mods and `tmux-prefix`; `herdr-app status`
    `errors: []`. Verified live: `alt-e` pair open/toggle-close, `herdr-nvim.reveal`,
    and `mods/herdr-nvim/bin/herdr-nvim open --tab <tab> README.md:1` opening the
    file in nvim with the tree beside it, and pair close leaving the person's
    own panes untouched.

## Auto Title — REMOVED 2026-12-30

Was installed (kryptamine/herdr-auto-title, `mod/` folder, v0.27.0: an
installer popup for a Go daemon that auto-names tabs from git branch,
running process, or agent session topic) and fully removed the same day:
a perma-running daemon for tab names felt like more machine than the job
needs. Uninstalled with the binary's own
`desktop uninstall` (service, unit file and copy all gone), mod folder,
`cmd-alt-t` key and empty staging dir removed; nothing of it remains on
this machine. Tabs keep the names Herdr gives them, and manual renames
stay yours. To re-add: the repo's `mod/` folder installs the same way
(see git history for the original audit + disclosure, commit 53a154d5).

## Not stowed (app-managed, do not symlink)

`settings.json`, `view.json`, `window.json`, `seen.json`, `shared.json`,
`installed.json`, `update-notes*`, `data/`, `frame/`, `layouts/` (including
`layouts/main-copy.json` and `layouts/.state/`), `themes/` (except the stowed
`themes/catppuccin.json` symlink), `icons/`, `telemetry/`, the shipped mods,
and the generated `*.d.ts` files — Herdr rewrites or atomically renames these,
which would break symlinks. Also app-managed inside `mods/`: the two **folder
paths** `mods/herdr-nvim/` and `mods/herdr-nvim-header/` themselves (real dirs
whose `main.js`/`mod.json`/`bin/herdr-nvim` files are stow symlinks, plus
`mods/herdr-nvim/.cache/` — see herdr-nvim section above).
