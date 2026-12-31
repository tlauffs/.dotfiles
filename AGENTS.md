# AGENTS.md — working in ~/.dotfiles

Personal dotfiles, managed with **GNU Stow**. Branch `master`, remote
`git@github.com:tlauffs/.dotfiles.git`. `nvim/.config/nvim` is a git submodule
(`git@github.com:tlauffs/nvim.git`) — leave it alone unless the task is explicitly
about Neovim config.

For machine-specific setup notes that must outlive app updates, read and update
`herdr-app/.config/herdr-app/AGENTS.local.md` (stowed to
`~/.config/herdr-app/AGENTS.local.md`, which Herdr never overwrites). Never edit
`~/.config/herdr-app/AGENTS.md` or `.d.ts` files — Herdr regenerates them.

## GNU Stow layout and safety rules

- Each top-level directory (`bash`, `fish`, `nvim`, `tmux`, `hyprland`, `herdr-app`,
  `scripts`, …) is a Stow package. Running `stow <pkg>` from this repo links its
  contents into `$HOME` (`/home/tim`, the default target when run from
  `/home/tim/.dotfiles`). `.stowrc` only sets `--ignore` rules.
- Symlinks already exist for stowed paths — edit the tracked files in this repo
  in place; never replace a symlink in `$HOME` with a regular file.
- **Never run `stow -D herdr-app` or broad `stow -D .`, and never delete
  `~/.config/herdr-app/keys.json`.** Herdr **regenerates a default `keys.json`**
  whenever that file is missing, wiping custom bindings in the live app.
  Re-running plain `stow herdr-app` from this repo to add new symlinks is safe
  (it skips already-correct symlinks and only complains on real-file conflicts;
  `--adopt` moves a conflicting real file into the repo). `--no-folding` is only
  for when you specifically want real directories in `$HOME` with per-file
  symlinks instead of folder symlinks.
- Stowed folder symlinks mean Herdr writes generated files (`gpui-kit.d.ts`,
  `herdr.d.ts`, `jsconfig.json`) *through* the symlink into this repo. They are
  in `.gitignore` — leave them untracked.
- App-managed paths in `~/.config/herdr-app/` (`settings.json`, `view.json`,
  `window.json`, `shared.json`, `seen.json`, `installed.json`, `update-notes*`,
  `data/`, `frame/`, `layouts/`, `icons/`, shipped mods, Herdr's `AGENTS.md`) are
  **not** stowed — never symlink or track them here. `themes/` has only
  `catppuccin.json` stowed. Personal notes belong only in `AGENTS.local.md`.

## `herdr-app/` package and mod mirrors

Stowed under `herdr-app/.config/herdr-app/`:

- `keys.json` → `~/.config/herdr-app/keys.json` (file symlink)
- `AGENTS.local.md` → `~/.config/herdr-app/AGENTS.local.md` (file symlink)
- `themes/catppuccin.json`
- `mods/better-picker/`, `mods/tmux-prefix/`, `mods/wt/`, `mods/copy-mode/` →
  whole-folder symlinks into `~/.config/herdr-app/mods/<name>/`
  (`better-picker` and `wt` are this user's recipes published via `herdr-mods`;
  `tmux-prefix` and `copy-mode` are third-party upstream mods, see
  `AGENTS.local.md` for their sources).

How multi-file and symlinked mods actually behave here (verified live):

- Relative ES imports (`./lib.js`, `./sub/helper.js`) **do** work inside a stowed
  folder symlink, as long as the imported file is inside the **same mod folder**
  once canonicalized. What Herdr's loader rejects is any import resolving outside
  the mod's own folder (`../other/x.js`, or a `./lib.js` that is itself a symlink
  to a file outside the folder).
- Sibling shell scripts (like `copy-mode.sh`) run fine through folder symlinks
  when invoked by path string (`"${HERDR_APP_HOME}/mods/<name>/script.sh"`).
- `better-picker` and `wt` are intentionally single-file `main.js` recipes (per
  their `RECIPE.md` `Built from`) — keep them single-file when editing them
  unless you update their `RECIPE.md` to match. Other mods may be multi-file.
- Full Herdr mod rules and `herdr-mods` repo conventions: see `~/Projects/herdr-mods/AGENTS.md`
  and Herdr's own `~/.config/herdr-app/AGENTS.md`.

Consequences for `better-picker` (and `wt`) mirrors:

- `~/.config/herdr-app/mods/better-picker/main.js` **is**
  `herdr-app/.config/herdr-app/mods/better-picker/main.js` via symlink. Saving it
  hot-reloads copies in place and dismisses an open `better-picker` popup — batch
  edits and don't repeatedly save while the user is using the picker.
- Edit `main.js` / `mod.json` **here in `.dotfiles` first**, then copy
  byte-for-byte to `~/Projects/herdr-mods/better-picker/mods/better-picker/`
  (`wt` → `~/Projects/herdr-mods/wt/mods/wt/`) and verify with `cmp`. Update
  `herdr-mods` docs (`RECIPE.md`, `README.md`) and the mod's section + Disclosure
  in `AGENTS.local.md` in the same change.

## Code style & change discipline

- Follow best practices; keep changes simple and minimal — smallest clean diff,
  matching existing style and structure, no unrelated reformatting.
- No unnecessary comments (comment only non-obvious constraints or *why*);
  update or remove notes that would become stale.
- Don't over-abstract without a good reason; no speculative helpers or options.
- Keep configs clean: no dead entries, debug leftovers or untracked generated
  files; don't commit submodule pointer bumps you didn't intend.

## Verifying and committing

- Mods: `herdr-app check ~/.config/herdr-app/mods/<name>` must pass with no
  warnings; `herdr-app status` `errors` should be `[]`.
- JSON edits (`keys.json`, `mod.json`): parse-check before committing.
- Test only in an isolated environment (own `HERDR_APP_HOME`, `HC_SESSION` and
  `XDG_STATE_HOME` under `/tmp`, window immediately moved to a separate hidden
  workspace) and clean up its window and every `HC_SESSION` core you started
  (`hc server stop`) — never create test spaces or popups in the user's live
  window unasked, and never stop the user's default `herdr-core` or `herdr-app`.
- Commit on `master`, staging only the intended files (`git status` / `git diff`
  first). When publishing a `better-picker` change, commit and push **both**
  `.dotfiles` and `~/Projects/herdr-mods` (`main`) when the user asks to push.
