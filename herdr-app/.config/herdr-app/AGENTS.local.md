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
  the next raw key. tmux-default bindings: `%` split right, `"` split down,
  `c` new tab, `x` close pane, `n`/`p` tabs next/prev, `1–9,0` select tab (0=10),
  `hjkl`/arrows focus pane (repeatable), `J`/`K` space next/prev (repeatable),
  `z` zoom pane, `d` minimize window, `?` all bindings, Esc cancels. After a
  repeatable action there is 500 ms to repeat without re-pressing Ctrl+B.
- Trade-off (accepted): Ctrl+B no longer reaches terminal programs — shell loses
  readline backward-char; tmux-in-terminal is gone anyway (tmux abandoned).
  `Ctrl+B Ctrl+B` still sends a literal ^B through.
- Disclosure (from the mod's RECIPE.md): the mod runs `hc` to send literal keys
  to the terminal (pass-through + repeat replay). No network access; it reads no
  files outside its own folder.
- Customization points: `BINDINGS` array and `REPEAT_MS` at the top of
  `mods/tmux-prefix/main.js`. Ideas not yet applied:
  - tmux-personal splits `o`/`p` instead of `%`/`"` (note: `p` is currently
    "previous tab" in the mod — one has to give).
  - pane resize binds: the recipe claims Herdr has no pane-resize command, but
    this build exposes `pane.resize` (direction/pane/px, default 40) — addable
    to BINDINGS. Note `J`/`K` are taken by space next/prev.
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

## Not stowed (app-managed, do not symlink)

`settings.json`, `view.json`, `window.json`, `seen.json`, `shared.json`,
`installed.json`, `update-notes*`, `data/`, `frame/`, `layouts/`, `themes/`,
`icons/`, `telemetry/`, the shipped mods, and the generated `*.d.ts` files —
Herdr rewrites or atomically renames these, which would break symlinks.
