# AGENTS.md — working in ~/.dotfiles

Personal dotfiles managed with **GNU Stow**, branch `master`. `nvim/.config/nvim`
is a git submodule — leave it alone (including its pointer in commits) unless the
task is explicitly about Neovim config.

Machine-specific Herdr notes live in `herdr-app/.config/herdr-app/AGENTS.local.md`
(stowed to `~/.config/herdr-app/AGENTS.local.md`, which Herdr never overwrites) —
read and keep it in sync. Never edit `~/.config/herdr-app/AGENTS.md` or `.d.ts`
files; Herdr regenerates them.

## Stow safety rules

- Stowed paths in `$HOME` are already symlinks here — edit the tracked files in
  this repo in place; never replace a symlink with a real file.
- **Never run `stow -D herdr-app` (or `stow -D .`), and never delete
  `~/.config/herdr-app/keys.json`.** Herdr regenerates default `keys.json` if it
  goes missing. Plain `stow <pkg>` from this repo is safe for adding links
  (`--no-folding` only if you want real dirs in `$HOME` with per-file symlinks).
- Herdr writes `gpui-kit.d.ts`, `jsconfig.json`, etc. through stowed folder
  symlinks into this repo — they are in `.gitignore`, leave them untracked.
- App-managed files and shipped mods in `~/.config/herdr-app/` are **not** stowed
  (see `AGENTS.local.md` → "Not stowed" for the full list); never track or symlink
  them here. Personal notes belong only in `AGENTS.local.md`.

## `herdr-app/` mods and the `herdr-mods` mirror

Stowed contents: `keys.json`, `AGENTS.local.md`, `themes/catppuccin.json` (file
symlinks), and `mods/{better-picker,tmux-prefix,wt,copy-mode}` (folder symlinks).
`better-picker` and `wt` are this user's recipes published from
`~/Projects/herdr-mods`; `tmux-prefix` and `copy-mode` are upstream third-party
mods (sources in `AGENTS.local.md`).

- **Module imports:** relative `./` imports work inside stowed folder symlinks as
  long as the file is inside the **same mod folder** once canonicalized. Imports
  escaping that folder (`../…`) or individual `.js` symlinks from outside it fail.
  Sibling scripts run via `${HERDR_APP_HOME}/mods/<name>/…` paths work fine.
  `better-picker` and `wt` are intentionally single-file recipes per their
  `RECIPE.md` — keep them single-file unless you update their `RECIPE.md`.
  Full Herdr API docs: `~/.config/herdr-app/AGENTS.md` and `herdr.d.ts`.
- **Mirror (`better-picker`, `wt`):** edit `main.js` / `mod.json` **here first**,
  then copy byte-for-byte to `~/Projects/herdr-mods/<recipe>/mods/<name>/` (verify
  with `cmp`), and update `herdr-mods` `RECIPE.md` + `README.md` and the mod's
  section + Disclosure in `AGENTS.local.md` together.
- **Hot reload:** saving a live `main.js` reloads it in place and dismisses its
  open popup — batch edits and don't repeatedly save while the user is typing in it.

## Code style & change discipline

- Follow best practices; keep changes simple and minimal, matching existing style.
- No unnecessary comments (update/remove stale notes); don't over-abstract without
  a good reason; no dead entries, debug leftovers or untracked generated files.

## Verifying and committing

- `herdr-app check ~/.config/herdr-app/mods/<name>` with no warnings; parse-check
  JSON edits; `herdr-app status` `errors` should be `[]`.
- Live tests only in an isolated environment (own `HERDR_APP_HOME`, `HC_SESSION`,
  `XDG_STATE_HOME` under `/tmp`, separate hidden workspace), cleaning up your test
  window and `hc server stop` on every `HC_SESSION` you started. Never create test
  popups/spaces in the user's live window unasked or stop the user's default core.
- Commit on `master` (`herdr-app: ...` for `herdr-app/` changes), staging only
  intended files. Push **both** `.dotfiles` and `~/Projects/herdr-mods` (`main`)
  when the user asks to publish/push a shared mod change.
