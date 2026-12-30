# Plan: migrate herdr TUI (tmux-style binds) -> herdr desktop app

Status: **leader key SOLVED** — installed the official `tmux-prefix` mod
(2026-07-17). Flat rebinding below is now the fallback for anything the mod
doesn't cover. Still open: resize binds, split-key preference, dotfiles
strategy, workmux.

Background: **tmux is abandoned entirely** — the herdr app does spaces
(sessions), tabs (windows) and pane splits natively, and herdr-core keeps
terminals alive when the window closes (replaces tmux detach). The tmux conf
is only a muscle-memory reference now.
Sources consulted: `herdr-app --skill`,
`~/.config/herdr-app/AGENTS.md`, `~/.dotfiles/herdr/.config/herdr/config.toml`
(TUI), `~/.dotfiles/tmux/.tmux.conf` (reference only), current
`~/.config/herdr-app/keys.json`.

## Current state

- **TUI** (`herdr`): stowed at `~/.config/herdr/config.toml`. tmux-style
  prefix `ctrl+b`:
  - `prefix+p` split_horizontal, `prefix+o` split_vertical
  - `prefix+q` close pane, `prefix+d` detach, `prefix+t` settings,
    `prefix+s` workspace picker
  - bare `k`/`j` navigate workspace up/down
  - `prefix+shift+1..9` switch workspace, `prefix+ctrl+1..9` focus agent
- **tmux conf** (muscle-memory reference): `C-h/j/k/l` pane nav (vim-aware),
  `o` split right (`split -h`), `p` split down (`split -v`), `H/J/K/L`
  resize ±5, `q` kill pane, `h` choose session, `g/G` workmux dashboard/sidebar,
  `r` reload.
- **Desktop app** (`herdr-app`): running, layout `main`, config in
  `~/.config/herdr-app` (NOT stowed). Default keys already cover a lot:
  - `alt-1..9` space.select, `alt-h/j/k/l` pane.go, `alt-shift-h/j/k/l` pane.swap
  - `ctrl-1..9` tab.select, `ctrl-pagedown/up` + `alt-[/]` tab next/prev
  - `ctrl-shift-o` split right, `ctrl-shift-e` split down
  - `ctrl-shift-x` close pane, `ctrl-shift-w` close tab, `ctrl-shift-z` zoom pane
  - `ctrl-shift-n` new space, `ctrl-shift-t` new tab, `ctrl-,` settings,
    `ctrl-shift-p` palette, `ctrl-shift-k` picker, `ctrl-shift-f` terminal search
  - zoom: `ctrl-=` / `ctrl--` / `ctrl-0`

## Model mapping (tmux -> herdr app)

| tmux      | herdr app | keys (defaults unless noted) |
|-----------|-----------|------------------------------|
| session   | space     | `alt-1..9` select, `ctrl-shift-n` new |
| window/tab| tab       | `ctrl-1..9` select, `ctrl-shift-t` new, `ctrl-shift-w` close, `ctrl-pagedown/up` + `alt-[/]` next/prev |
| pane/split| pane      | `ctrl-shift-o` split right, `ctrl-shift-e` split down, `alt-hjkl` navigate, `ctrl-shift-x` close, `ctrl-shift-z` zoom |
| detach    | —         | unnecessary: close window, terminals persist in herdr-core |

## Prefix mode: RESOLVED via `tmux-prefix` mod (2026-07-17)

The earlier "no prefix mode" constraint was about `keys.json` alone — it turns
out there IS an official mod: `herdrdev/tmux-prefix` (from
`github.com/herdrdev/herdr-layout-examples`, `tmux-prefix/`).

**Installed:**
- `~/.config/herdr-app/mods/tmux-prefix/` (`main.js`, `mod.json`; RECIPE.md and
  preview.png intentionally left out per AGENTS.md).
- `~/.config/herdr-app/keys.json` merged (backup: `keys.json.bak-before-tmux-prefix`):
  - `global.ctrl-b` and `terminal.ctrl-b` → `mod.open:tmux-prefix`
  - `mod:tmux-prefix.ctrl-b` → `tmux-prefix.send-prefix` (literal ^B pass-through)
- No conflicts with existing keys. Verified: `herdr-app check` passed,
  `herdr-app status` shows `errors: []`, no `.error` files.

**What it gives you:** Ctrl+B opens a popup ("waiting for a key") capturing the
next raw key. Bindings are tmux **defaults**: `%` split right, `"` split down,
`c` new tab, `x` close pane, `n`/`p` tabs next/prev, `1–9,0` select tab (0=10),
`hjkl`/arrows focus pane (repeatable), `J`/`K` space next/prev (repeatable),
`z` zoom, `d` minimize window, `?` all bindings, Esc cancel, Ctrl+B sends
literal ^B. After a repeatable action, 500 ms to repeat without re-pressing
Ctrl+B (each repeat restarts the timer).

**Trade-offs to know:**
- Ctrl+B no longer reaches terminal programs (readline backward-char, and
  tmux-inside-a-terminal is gone anyway). `Ctrl+B Ctrl+B` still reaches them.
- The popup steals focus while open — bare keys typed elsewhere go to terminals
  as usual; the mod only lives while the popup is up (no timeout).
- Mod files are read-only on upgrade? No — mods in your config dir are yours;
  only *shipped* ones get replaced. Editing `main.js` is safe and persistent.

**Customization points** (top of `mods/tmux-prefix/main.js`):
- **APPLIED (2026-07-17):** `BINDINGS` now mirrors `~/.tmux.conf` on top of the
  mod's tmux defaults — `o`/`%` split right, `p`/`"` split down, `q`/`x` close
  pane, `H`/`J`/`K`/`L` resize (repeatable, 40 px ≈ tmux's 5 cells; the recipe's
  "no pane.resize" claim is outdated), `h` opens the `picker` mod (tmux
  choose-session equivalent). Dropped: mod-default `p` = prev tab and `J`/`K`
  = space next/prev — fallbacks remain in flat keys (ctrl-pageup/down,
  ctrl-shift-pageup/down, alt-[/], alt-1..9). Verified: `herdr-app check` +
  `status` clean, popup screenshotted with the new list.
- `REPEAT_MS = 500` — repeat window (kept at default).
- Deferred: workmux `g`/`G`, `r` reload (no app equivalent), bare `C-hjkl`
  (would eat terminal input; prefix + alt-hjkl cover it).

**Disclosure (from RECIPE.md, per AGENTS.md):** the mod runs `hc` to send
literal keys to the terminal (that's the ^B pass-through / repeat replay).
No network access, no reading files outside its folder.

## Proposed mapping (tmux/TUI muscle memory -> app)

| Muscle memory      | App command                          | Proposed key        | Notes |
|--------------------|--------------------------------------|---------------------|-------|
| split right (`o`, TUI `prefix+o`) | `pane.split right`    | `ctrl-shift-o`      | already bound ✓ |
| split down (`p`, TUI `prefix+p`)  | `pane.split down`     | `ctrl-shift-e` (keep) **or** `ctrl-shift-p` | see Open Q1 |
| close pane (`q`, TUI `prefix+q`)  | `pane.close`          | `ctrl-shift-x`      | already ✓ |
| detach (`prefix+d`)               | —                     | *dropped*           | tmux abandoned; closing the window already keeps terminals alive |
| settings (`prefix+t`)             | `app.settings`        | `ctrl-,`            | already ✓ |
| workspace picker (`prefix+s`, tmux `h`) | `mod.open picker` / `app.palette` | `ctrl-shift-k` / `ctrl-shift-p` | already ✓ |
| switch workspace (`prefix+shift+1..9`) | `space.select:N`  | `alt-1..9`          | already ✓ (1-indexed, same as TUI) |
| focus agent (`prefix+ctrl+1..9`)  | `agent.select:N`      | *add* `alt-shift-1..9` | currently unbound; closest free tmux-ish combo |
| pane nav (`C-hjkl`, TUI n/a)      | `pane.go`              | `alt-h/j/k/l`       | already ✓; `ctrl-hjkl` would break vim/shell, alt is the app idiom |
| workspace up/down (bare `k`/`j`)  | `space.prev/next`      | keep `ctrl-shift-pageup/down` | bare keys go to terminal; `alt-k/j` taken by pane.go — see Open Q3 |
| resize ±5 (tmux `H/J/K/L`)        | `pane.resize <dir> px 5`? (px default 40) | *add* `ctrl-alt-shift-h/j/k/l`? | `alt-shift-hjkl` taken by pane.swap (no tmux equivalent) — Open Q2 |
| zoom pane (`prefix+z`-ish)        | `pane.zoom`             | `ctrl-shift-z`      | already ✓ |
| workmux `g`/`G`                   | —                        | skip (tmux-popup specific) | optional: custom mod later |
| reload (`tmux r`)                 | —                        | nothing to bind     | keys.json edits apply live |

## Changes

1. **`~/.config/herdr-app/keys.json`** (the only functional change):
   - add `alt-shift-1..9` -> `agent.select:1..9` (replaces TUI `prefix+ctrl+1..9` focus-agent)
   - add (if agreed) pane resize bindings
   - optionally move split-down key (Open Q1)
2. **`~/.config/herdr-app/AGENTS.local.md`**: create with notes documenting the
   tmux-style mapping and why (skill says this is where lasting personal notes
   go; Herdr never overwrites it).
3. **Dotfiles management** — RESOLVED (2026-07-17): stow a new `herdr-app/`
   package (option a, refined): `keys.json`, `AGENTS.local.md`, and
   `mods/tmux-prefix/` (main.js, mod.json, jsconfig.json — the app-generated
   `gpui-kit.d.ts` is gitignored via a repo `.gitignore` rule, since the app
   rewrites it through the stow symlink). Stowed with `stow --adopt` (keys.json
   existed as a real file). README stow commands updated.
   - Learned: Herdr regenerates `keys.json` with defaults **when the file is
     missing** (deleting it lost the merge once); an *edited* file is treated as
     yours and never rewritten — so keep it present, use `--adopt`, never
     delete-then-stow.
   - Still app-managed (never stow): `settings.json`, `view.json`, `window.json`,
     `seen.json`, `shared.json`, `installed.json`, `data/`, `frame/`, `layouts/`,
     `themes/`, `icons/`, shipped mods, root `*.d.ts`.
4. **`settings.json`**: no changes expected (TUI `sidebar_width = 32` has no
   direct equivalent; sidebar size is remembered per-click). Leave app-managed.
5. **TUI config** (`herdr/.config/herdr/config.toml`): leave stowed and
   working until the desktop setup is confirmed, then optionally remove from
   stow list (README mentions `herdr` in stow commands).
6. **Verification** after every edit: `herdr-app status` (check `errors` /
   `keys.error`), press-test the new keys in the running window, `herdr-app shot`
   if layout changes happen.

## Open questions (to refine)

1. **Split down**: keep `ctrl-shift-e`, or rebind to `ctrl-shift-p` (matches
   tmux `p`) and move palette elsewhere (e.g. `ctrl-shift-,` or `ctrl-alt-p`)?
2. **Pane resize**: want it? If yes, which keys — `ctrl-alt-shift-hjkl`
   (awkward) or displace `pane.swap` (alt-shift-hjkl)?
3. **Workspace k/j nav**: accept `ctrl-shift-pageup/down` as the substitute for
   bare `k`/`j`, or sacrifice `alt-k/j` pane up/down for `space.prev/next`?
4. ~~Dotfiles~~ — RESOLVED: stow `herdr-app/` package (see Changes §3).
5. ~~Detach~~ — dropped (tmux abandoned).
6. **workmux `g`/`G`**: skip for now (tmux-popup specific); revisit later if
   the agent dashboard is wanted in the app.
