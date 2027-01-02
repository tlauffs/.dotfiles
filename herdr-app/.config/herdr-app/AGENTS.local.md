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
  - `w` worktree hub (opens the `wt` mod — lists checkouts with open/dirty/
    locked/prunable badges, `n` new shell worktree and `a` new worktree+agent
    after env copy and setup, `s` run setup, `d` built-in remove dialog, `p`
    prune; added 2026-12-30 in the workmux `g` slot, reworked 2026-01-01)
  - `g` open/close the git changes panel (selects `changes` in the
    `panel-body` stack and shows `panel`, or hides `panel` when changes is
    already showing — the tabs mod's panel-button logic; implemented as a
    `togglePanel` function entry in BINDINGS; removed briefly for herdr-nvim
    on 2026-12-31 and restored the same day when herdr-nvim was removed)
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
  warns when agents have status `blocked` / need you). `Tab`/`Shift+Tab` are
  bound once per runtime via `cx.bind_keys` under key context `BetterPicker`
  and handled by the panel's `.on_action("better-picker.toggle-view")`: GPUI
  focus traversal otherwise eats bare Tab before `on_key_down`, blurring the
  prompt so later typing stopped working (fixed 2027-01-02, verified in
  isolated Herdr 0.1.21). Agents mode is a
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
  rows). Space rows
  with tabs have a chevron to fold their tabs/agents without jumping; `←`/`→`
  collapse/expand the selected repo or space row with an empty prompt (Enter
  toggles repo rows, jumps on space rows); fold state is per open session.
  At the bottom of Spaces browse is an **Actions** section of New space rows
  per host (added 2026-12-31): `New space` (`This computer` sub, `machine: null`)
  plus `New space on <m>` for every non-temporary machine (union of `hc machine
  ls` non-temp records, `machines()` and `spaces()` `s.machine`, so hosts with
  zero open spaces are listed too; `hc machine ls` refreshes every 10s in
  Spaces mode). Machine header dividers (`This computer` and connected remote
  hosts) also have a small `+` button on the right (omitted when offline) that
  creates a space on that machine; headers themselves stay non-selectable
  (`rowType: "header"`) and header clicks/Enter do nothing. Action rows are
  `rowType: "action"` with keys `action:new-space:local` / `action:new-space:<m>`,
  selectable by arrows/Enter/click, preview shows `New space` metadata (Machine,
  Folder, no terminal snapshot) and footer `↵ create`. Creating runs
  `performAction` which guards `leaving`/`closed` (no double-create), closes the
  picker, then synchronously calls `run("space.new", { machine: m || "" })` —
  always explicit `machine` (`""` for local, never the focused space's machine),
  no `name`/`folder` override (Herdr auto-names and uses focused folder on same
  machine else host home, shows space at once, native toast on failure), never
  writes `jump.json`. In Spaces search, action rows appear **only** when the
  query has a create-intent token (`new`, `create`, `add` or a `+…` token, e.g.
  `new hetzner`); plain `space` or host searches return destinations only, and
  `results / total` always counts destinations only. There is no `New tab`
  action row. Plain space search results are flat score-ranked rows (no machine
  headers) covering all spaces, tabs and agents: label then adjacent brighter
  path/breadcrumb (`sub`), with an accent server-icon machine chip on remote
  rows.
- Preview shows metadata plus a bottom-anchored text snapshot of the chosen
  space/tab/agent terminal (`terminalRows` 96 rows, `hc read --lines 96`
  fallback), filling the full-height preview pane; refreshed live every
  300 ms while open (fallback reads throttled to 700 ms, no live terminal
  embed).
- Pins and recents persist in `~/.config/herdr-app/jump.json` (new schema:
  `{pins:[{slot,key,kind,label}],recents:[...]}`; not the old `hints.json`).
  Pins keep their slot; recents keep latest 12, show first 6. Dead pins
  (`prunePins`: target key no longer in `spaces()`/`agents()`) are removed from
  `this.pins` and saved back to `jump.json` on load and every 300 ms poll while
  open, freeing their slot; pins on remote machines whose `machines()` layout is
  `loading`/`unavailable` (offline) are kept until reachable. Store writes
  are serialized/retried and awaited before jump closes the popup.
- Bindings: global `ctrl-shift-k` → `mod.open:better-picker` (replaces picker), leader
  `ctrl+b` then `h` or `s` → `mod.open:better-picker` (both entries in
  `mods/tmux-prefix/main.js`). Ad hoc `herdr-app do mod.open --name better-picker`.
- Disclosure: no network. Runs `git rev-parse --path-format=absolute
  --git-common-dir --show-toplevel` per space (live pane cwd, fallback space
  folder; on that space's machine, 8s timeout), `hc machine ls --json`,
  `hc read`, and Herdr's `terminalRows`. Reads/writes `jump.json` in Herdr app home and updates
  Herdr's shared `space.colors` via `setShared`; uses shipped
  `workspace-chrome` SVGs. Runs Herdr's `space.new { machine }` (local `""` or
  machine name) only when the person activates a New space action row or clicks
  a machine header `+`. Check
  passes (`herdr-app check mods/better-picker`; no warnings).
- Publish recipe assets in `~/Projects/herdr-mods`: `better-picker/RECIPE.md`,
  `better-picker/keys.json`, `better-picker/preview.png`, `better-picker/preview-agents.png`,
  `better-picker/mods/better-picker/{main.js,mod.json}` (`main.js`/`mod.json` mirror
  the stowed dotfiles copies byte-for-byte). Store file stays `jump.json` in app home.
  Repo layout, `.dotfiles` stow mirror rules and code-style basics are documented in
  `~/Projects/herdr-mods/AGENTS.md`.

## wt mod (worktree hub, reworked 2026-01-01)

- Live source stowed at `herdr-app/.config/herdr-app/mods/wt/{main.js,mod.json}`
  (`mods/wt` folder symlink in `~/.config/herdr-app/mods/`), mirrored byte-for-byte
  to `~/Projects/herdr-mods/wt/mods/wt/` alongside `RECIPE.md`, `README.md`,
  `preview.png`, `keys.json`. Single-file `main.js`; `mod.json` is a `kind:
  "popup"` `frame: "none"` overlay (660 × 490, at top offset 64) and `wt` paints
  its own centered `640 × 460` `rounded(12)` card styled like `better-picker`
  (unified `t.background`, `t.border` hairlines, unboxed inputs, accent-semibold
  `hint()` footers, left-accent selected rows — no gray `t.popover` card or
  boxed pills). Esc closes via host on popups; back to list is `‹ list` or `q`
  on selector fields.
- Open with leader `w` (`Ctrl+B w` in `tmux-prefix`) or `mod.open:wt` (recipe
  `keys.json` snippet suggests `ctrl-shift-g`, not merged — Tim uses `Ctrl+B w`).
- List: main checkout first then last commit; `main checkout`, `open`, `dirty`
  (from `git --no-optional-locks -c core.fsmonitor=false status --porcelain`,
  skipped on prunable), `prunable`, `locked` badges. `↵` jumps to existing space
  or opens `space.new` (explicit `machine`), `d` opens Herdr's shipped `worktree`
  remove dialog (`openOverlay` 440×260, branch survives, no teardown hooks),
  `p` runs `git worktree prune`.
- `n` (worktree for you) and `a` (worktree + agent): in-dialog create form
  (branch, base `main`/`HEAD`/`origin/<default>`, agent picker from
  `knownAgents({ on })` with `opencode` first, optional task prompt; `Tab` moves
  fields, `↵` submits, `esc` closes dialog, `‹ back to list` or `q` on selector
  returns to list). `wt` itself runs `git worktree add` into `settings.json`'s
  `worktrees.directory` (default `~/.herdr/worktrees/<repo>/<slug>`).
  - Env seeding before opening space: copies `.worktreeinclude` matches (or
    `.env` + `.env.local` when no `.worktreeinclude`) — only gitignored files
    (`git ls-files` + `git check-ignore`), never overwriting existing files,
    via `exec` on target machine.
  - Setup before agent: custom per-repo `setup` command from `~/.config/herdr-app/wt.json`
    (`{"repos": {"/abs/main/checkout": {"setup": "..."}}}`, matched on `repo.main`);
    when unset, lockfile install (`npm ci --prefer-offline...` etc., skipped if
    `node_modules` exists). `wt.json` is stowed (file symlink into dotfiles
    `herdr-app/` package, created 2026-01-01); only `wt` reads it (never rewritten
    by Herdr), so keep it valid strict JSON (no comments). Setup runs in Tab 1 of
    the new space via a `bash -c` runner
    (`RUN_SETUP`): `n` then drops to interactive shell with status banner; `a`
    only starts agent on exit 0 (prompt via `opencode --prompt` / `pi --` argv
    in same terminal; when there is no setup, uses Herdr native `space.new`
    `argv` + `task`). Setup output is `tee`'d to a `mktemp` log; banner runs via
    `fish -i -C` because Tim's fish `config.fish` runs `clear` (wipes
    scrollback) on startup and `-C` runs after config so failure banner + log
    path stay visible above prompt.
  - `s` on a row runs setup (or lockfile install if `node_modules` missing) in
    a `setup` tab of its open space (or new space), never auto-running agent.
  - Windows checkout paths skip `.env` copy and `bash` setup runner.

- Disclosure: no network calls, no background daemons, writes no store files
  itself (shell `mktemp` logs and `cp` copies happen on the target machine).
  Runs `git`, `sh` and `bash` via `exec` on the space's machine (`on`) for repo
  lookup, worktree list/add/prune/status, `.worktreeinclude` candidate
  matching and file copies; reads `settings.json` and `wt.json` locally and
  `.worktreeinclude` via `readTextFile` (on remote machine for remote spaces).
  Launches spaces/tabs with terminal `argv` that run lockfile installs or
  user-configured `wt.json` `setup` commands (and for `a` start the chosen
  agent afterwards). `knownAgents({ on })` checks installed agents. Opens
  shipped `worktree` remove dialog for removal. Uses shipped
  `mods/workspace-chrome/{branch,plus,folder}.svg` icons and `svg` from
  `gpui-kit`. Check passes (`herdr-app check mods/wt`, zero warnings).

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

## herdr-nvim — REMOVED 2026-12-31

Was installed (ChmaraX/herdr-nvim v1.4.0: per-tab nvim sidebar + 300px file
tree in a side panel slot, mod + header mod) and fully removed the same day —
the person decided they didn't need it. Everything of it is gone:

- Stowed `mods/herdr-nvim` and `mods/herdr-nvim-header` deleted from `.dotfiles`
  and their live folders removed directly from `~/.config/herdr-app/mods/`
  (never run bare `stow -D herdr-app` — that would also unlink `keys.json`,
  which Herdr regenerates with defaults when missing). Also removed
  `herdr-app/vendor/herdr-nvim/` and `herdr-app/build-herdr-nvim.sh`.
- `alt-e` / `alt-o` / `alt-shift-e` removed from stowed `keys.json`; `leader g`
  ("Toggle changes panel") and its `togglePanel`/`find` helpers restored in
  `tmux-prefix/main.js`.
- Layout back on shipped `main` (`herdr-app do layout.switch --name main`);
  `main-copy.json` and `layouts/.state/main-copy.json` deleted; `main.json`
  itself verified untouched (0 herdr-nvim references).
- Runtime/state/caches uninstalled: `~/.local/share/herdr-nvim/` (39MB binary +
  Lua), `~/.local/state/herdr-nvim/`, `~/.local/share/gpui-shell/apps/herdr-nvim-*`,
  `/run/user/1000/herdr-nvim/`, `mods/.herdr-nvim.lock`, `data/herdr-nvim` all
  removed; 4 `herdr-nvim.*` keys removed from `shared.json`; `installed.json`
  had no entries left; 8 finished herdr-nvim terminals (`t72`, `t75`, `t77`,
  `t79`, `t7b`, `t7h`, `t7q`, `t7t`) and their `.snap` files removed via `hc rm`.
  No herdr-nvim daemons or `nvim --remote-ui` processes remain.
- Test artifacts removed (`herdr-nvim-test-notes.md`, temporary `README.md`
  comment; `.gitignore` and `README.md` reverted to pre-install bytes).
  Verified `herdr-app status` on `main` with `errors: []` and `check` clean.

Useful lessons from that experiment:

- **Physical `Alt+E` types `€` on this keyboard setup:** pressing Alt+E in a
  Herdr terminal put a literal `€` in OpenCode's prompt (level-3 / AltGr euro
  mapping, not Herdr's `alt` modifier). That's why an `alt-e` binding "did
  nothing" on a physical press, while sending `ALT`+`e` directly to Herdr's
  surface (`hyprctl eval 'hl.dispatch(hl.dsp.send_shortcut({ mods = "ALT", key = "e", win = "address:<herdr win>" }))'`)
  triggered it fine. Don't assume `alt-e` (or other Alt+letter) works physically
  without testing for level-3 characters first.
- **Stowing multi-file Herdr mods (refined & verified live 2026-12-31):** Herdr's
  module sandbox root is the mod's own canonical folder. Relative `./` imports
  work fine inside a whole-folder stow symlink (`mods/my-mod` → `.dotfiles/.../my-mod`
  importing `./lib.js` or `./sub/x.js` tested OK in both `herdr-app check` and a
  live window). What fails is resolving OUTSIDE that canonical mod folder:
  `../other-mod/x.js` (even inside `appHome`) or a `./lib.js` that is itself an
  individual symlink to a file outside the folder (error ``module `./lib.js`
  resolves outside the application directory `<mod folder>` ``), or a symlinked
  `main.js` entry pointing outside the folder so `./…` can't be found under
  `mods/<name>`. `herdr-nvim`'s generation-folder layout (`gen/<id>/` + pointer
  files) was that case — normal single-folder multi-file mods work with plain
  stow folder symlinks without esbuild bundling. Non-JS scripts run by path
  (`${HERDR_APP_HOME}/mods/<name>/script.sh`) work through symlinks too. Also `fs/promises`
  writes are a `cap-std` sandbox rooted at `appHome`, so writing `.cache` inside
  `mods/<name>/` needs `<name>` itself to be a real directory (not a folder
  symlink into `.dotfiles`) via `stow --no-folding` with pre-created real dirs.
  A brand-new mod folder isn't `mod.open`-able until Herdr's `mods/` scan sees
  it (give it a second after `mkdir`).
- **herdr-nvim fit on this setup / WSL:** upstream's installer uses generation
  folders (`gen/<id>/` + pointer `main.js` + compiled launcher reading
  `install.json`) and rewrites `keys.json` via atomic rename (which breaks a
  stow symlink if run directly). Its `alt-o` picker only reads session logs of
  pi, Claude Code, Codex and Antigravity (`agy`) — for OpenCode it falls back to
  `git diff HEAD` + paths on screen. On Windows+WSL it runs `exec` locally on
  the Windows host rather than inside WSL, and upstream `app-install` isn't
  WSL-space-native.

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
`installed.json`, `update-notes*`, `data/`, `frame/`, `layouts/`, `themes/`
(except the stowed `themes/catppuccin.json` symlink), `icons/`, `telemetry/`,
the shipped mods, and the generated `*.d.ts` files —
Herdr rewrites or atomically renames these, which would break symlinks.
