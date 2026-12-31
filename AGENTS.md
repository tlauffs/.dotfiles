# AGENTS.md — working in ~/.dotfiles

Personal dotfiles, managed with **GNU Stow**. Branch `master`, remote
`git@github.com:tlauffs/.dotfiles.git`. `nvim/.config/nvim` is a git submodule
(`git@github.com:tlauffs/nvim.git`) — leave it alone unless the task is explicitly
about Neovim config.

For machine-specific setup notes that must outlive app updates, read and update
`herdr-app/.config/herdr-app/AGENTS.local.md` (stowed to
`~/.config/herdr-app/AGENTS.local.md`).

## GNU Stow layout and safety rules

- Each top-level directory (`bash`, `fish`, `nvim`, `tmux`, `hyprland`, `herdr-app`,
  `scripts`, …) is a Stow package rooted at `$HOME` (`/home/tim`): running
  `stow <pkg>` from this repo links `herdr-app/.config/herdr-app/...` to
  `~/.config/herdr-app/...`, and so on. `.stowrc` only ignores `.stowrc`, `temp/*`
  and `nix/*`.
- Symlinks already exist for stowed paths — edit the tracked files in this repo
  in place; never replace a symlink with a regular file in `$HOME` (Herdr's
  `keys.json` and mods rely on the symlink pointing here).
- **Never run `stow -D herdr-app` (or broad `stow -D .`) on this machine.** It
  unlinks `~/.config/herdr-app/keys.json`, and Herdr **regenerates a default
  `keys.json`** whenever that file is missing, wiping custom bindings from the
  live app. Never delete `keys.json` to re-stow it; to add a new file to an
  existing package, create it here and link it with `stow --no-folding` (or a
  targeted symlink) without unlinking existing files.
- Stowed directory symlinks mean Herdr writes generated files (`gpui-kit.d.ts`,
  `herdr.d.ts`, `jsconfig.json`) *through* the symlink into this repo. They are
  covered by `.gitignore` — never force-add or commit them.
- App-managed files in `~/.config/herdr-app/` (`settings.json`, `view.json`,
  `window.json`, `shared.json`, `seen.json`, `installed.json`, `update-notes*`,
  `data/`, `frame/`, `layouts/`, `icons/`, shipped mods, and Herdr's own
  `AGENTS.md` which Herdr overwrites) are **not** stowed — never symlink or track
  them here. Personal notes belong only in `AGENTS.local.md`.

## `herdr-app/` package and mod mirrors

Stowed contents under `herdr-app/.config/herdr-app/`:

- `keys.json` → `~/.config/herdr-app/keys.json`
- `AGENTS.local.md` → `~/.config/herdr-app/AGENTS.local.md`
- `themes/catppuccin.json`
- `mods/better-picker/`, `mods/tmux-prefix/`, `mods/wt/`, `mods/copy-mode/` →
  whole-folder symlinks into `~/.config/herdr-app/mods/<name>/`

Consequences for `better-picker` (and `wt`):

- `~/.config/herdr-app/mods/better-picker/main.js` **is**
  `herdr-app/.config/herdr-app/mods/better-picker/main.js` via symlink. Herdr
  hot-reloads on save and dismisses the open `better-picker` popup — batch
  edits and warn/coordinate rather than saving repeatedly while the user is
  using the picker.
- Keep mods single-file (`main.js` + `mod.json`, no relative `./` imports):
  Herdr's loader rejects relative imports in symlinked mod folders.
- `better-picker` (and `wt`) is published from `~/Projects/herdr-mods` (branch
  `main`, `git@github.com:tlauffs/herdr-mods.git`). Edit `main.js` / `mod.json`
  **here in `.dotfiles` first**, then copy byte-for-byte to
  `~/Projects/herdr-mods/better-picker/mods/better-picker/` and verify with
  `cmp`. Update both `herdr-mods` docs (`RECIPE.md`, `README.md`) and the
  `better-picker` section + Disclosure in `AGENTS.local.md` in the same change.
- Full layout and mirror workflow: `~/Projects/herdr-mods/AGENTS.md`.

## Code style & change discipline

- Follow best practices; keep changes simple and minimal — smallest clean diff,
  matching existing style and structure, no unrelated reformatting.
- No unnecessary comments (comment only non-obvious constraints or *why*);
  update or remove comments and notes that would become stale.
- Don't over-abstract without a good reason; no speculative helpers or options.
- Keep configs clean: no dead entries, debug leftovers, or un-ignored generated
  files; don't commit submodule pointer bumps you didn't intend.

## Verifying and committing

- Mods: `herdr-app check ~/.config/herdr-app/mods/<name>` must pass with no
  warnings; `herdr-app status` should show `errors: []`.
- JSON edits (`keys.json`, `mod.json`): parse-check before committing.
- Test only in an isolated environment (own `HERDR_APP_HOME`, `HC_SESSION` and
  `XDG_STATE_HOME` under `/tmp` on a separate workspace) and clean up its window
  and every `HC_SESSION` core you started (`hc server stop`) — never create test
  spaces or popups in the user's live window unasked, and never stop the user's
  default `herdr-core` or `herdr-app`.
- Commit on `master` with prefix `herdr-app: ...` for Herdr changes, staging only
  the intended files (`git status` / `git diff` first). When publishing a
  `better-picker` change, commit and push **both** `.dotfiles` and
  `~/Projects/herdr-mods` (`main`).
