# Set the editor to Vim
set -gx EDITOR nvim
set -gx VISUAL nvim


bind \cr fzf_history_opts
bind \cg fzf_git_log_opts


abbr yayf 'yay -Slq | fzf --multi --preview "yay -Sii {1}" | xargs -ro yay -S'

# Initialize Starship prompt
starship init fish | source

# Initialize Zoxide (ensure it's installed)
zoxide init --cmd cd fish | source

# starship
starship init fish | source

# greeting
set -g fish_greeting ""

# Hook for Direnv
# direnv hook fish | source

# aliases
abbr rm "rm -i"
abbr cp "cp -i"
abbr mv "mv -i"
abbr mkdir "mkdir -p"
abbr .. 'cd ..'
abbr ... 'cd ../..'
abbr wm 'workmux'

function workbench --wraps 'npx @schueco/workbench' --description 'workbench CLI via npx'
    npx @schueco/workbench $argv
end

# Add Neovim to PATH
set -Ux PATH /opt/nvim $PATH

# add to path
set -U fish_user_paths $HOME/.local/bin $fish_user_paths

# add npm path
set -gx PATH $HOME/.npm/global/bin $PATH

# Optional: for desktop detection
if test "$XDG_SESSION_TYPE" = "wayland"
    set -gx XDG_CURRENT_DESKTOP Hyprland
    set -gx XDG_SESSION_DESKTOP Hyprland
end

clear
fastfetch


function fzf_history_opts --description "Simple fuzzy history search with clean output"
    # Make sure history from other fish sessions is merged (optional)
    if test -z "$fish_private_mode"
        builtin history merge
    end

    # Get all history lines with null separator (handles multi-line commands safely)
    set -l selected_commands (
        builtin history --null |
        fzf --read0 --print0 --height=70% --layout=reverse --preview='echo {}' --preview-window=down:3:wrap
    )

    if test $status -eq 0 -a -n "$selected_commands"
        # Replace commandline with selected command(s)
        # Use string split0 to handle null-separated multi-selection safely
        for cmd in (string split0 $selected_commands)
            commandline --replace -- $cmd
        end
    end

    commandline --function repaint
end

# fzf_git_log_opts: fuzzy search through git log
function fzf_git_log_opts
    if not git rev-parse --git-dir > /dev/null 2>&1
        echo "Not a git repo" >&2
        return 1
    end

    set log (git log --oneline --color=always | fzf --ansi --reverse --height=60% \
        --preview 'git show --color=always --stat --patch {1}' \
        --preview-window=right:60%:wrap)

    if test -n "$log"
        set commit_hash (string split ' ' -- $log)[1]
        commandline --insert $commit_hash
    end
end


# gitf: fuzzy-pick a git repo in a multi-repo workspace and cd into it
function gitf --description "Fuzzy-pick a nested git repo (status + diff preview) and cd into it"
    argparse h/help -- $argv; or return
    if set -q _flag_help
        echo "usage: gitf [PATH]  pick a git repo below PATH (default: .), cd on enter"
        echo "       starts with dirty repos only (all repos if none are dirty)"
        echo "keys:  enter cd · ctrl-a all/dirty repos · ctrl-b changes/vs base branch · ctrl-l lazygit · esc cancel"
        return 0
    end
    if not type -q fzf
        echo "gitf: fzf is required" >&2
        return 1
    end

    set -l root (path resolve -- (string trim -r -c / -- (set -q argv[1]; and echo $argv[1]; or echo .)))
    if not test -d $root
        echo "gitf: not a directory: $root" >&2
        return 1
    end

    # Find .git dirs/files (repos, worktrees, submodules), repo depth <= 4
    set -l skip node_modules vendor .terraform dist build .cache
    set -l repos
    if type -q fd
        set repos (fd --hidden --no-ignore --max-depth 5 --glob --prune \
            --exclude={$skip} '.git' $root | path dirname)
    else
        set -l prune
        for d in $skip
            set -a prune -o -name $d
        end
        set repos (find $root -maxdepth 5 \( $prune[2..] \) -prune -o -name .git -prune -print | path dirname)
    end
    if test (count $repos) -eq 0
        echo "gitf: no git repos found under $root" >&2
        return 1
    end

    # One line per repo: <abs path> TAB <marker rel-path branch ↑ahead ↓behind ~changed ?untracked>
    set -l awkprog '
        /^# branch.head / { b = $3 }
        /^# branch.ab /   { a = substr($3, 2) + 0; bh = substr($4, 2) + 0 }
        /^[12u] /         { c++ }
        /^\? /            { u++ }
        END {
            rel = (r == root) ? "." : substr(r, length(root) + 2)
            s = "\033[36m" b "\033[0m"
            if (a)  s = s " \033[32m↑" a "\033[0m"
            if (bh) s = s " \033[31m↓" bh "\033[0m"
            if (c)  s = s " \033[33m~" c "\033[0m"
            if (u)  s = s " \033[35m?" u "\033[0m"
            dirty = (c || u)
            printf "%d\t%s\t%s %-40s %s\n", !dirty, r, (dirty ? "\033[31m●\033[0m" : " "), rel, s
        }'
    set -l list (mktemp)
    # status for all repos in parallel, dirty first, then by path
    printf '%s\0' $repos | GITF_ROOT=$root GITF_AWK=$awkprog xargs -0 -n1 -P8 sh -c \
        'git -C "$1" status --porcelain=v2 --branch 2>/dev/null | awk -v r="$1" -v root="$GITF_ROOT" "$GITF_AWK"' _ \
        | sort -t\t -k1,1n -k2,2 | cut -f2- >$list

    # Preview (sh), mode tracked by the preview label:
    #   " changes " (default): status -sb, staged diff, unstaged diff
    #   " vs base ":           commits + diff (incl. uncommitted) since merge-base with
    #                          origin/HEAD (fallback origin/main, origin/master, main, master)
    set -l color --color=always
    set -l pipe cat
    if type -q delta
        set color --color=never
        set pipe 'delta --paging=never --width=$FZF_PREVIEW_COLUMNS'
    end
    set -l preview 'r={1}
        h() { printf "\n\033[1;%sm── %s ──\033[0m\n" "$1" "$2"; }
        if [ "$FZF_PREVIEW_LABEL" = " vs base " ]; then
            b=$(git -C "$r" symbolic-ref -q --short refs/remotes/origin/HEAD)
            if [ -z "$b" ]; then
                for c in origin/main origin/master main master; do
                    if git -C "$r" rev-parse -q --verify "$c" >/dev/null; then b=$c; break; fi
                done
            fi
            [ -n "$b" ] || { echo "no base branch found (origin/HEAD, main, master)"; exit 0; }
            mb=$(git -C "$r" merge-base "$b" HEAD) || { echo "no common history with $b"; exit 0; }
            h 36 "commits since $b"
            git -C "$r" log --oneline --color=always "$mb..HEAD"
            h 36 "diff vs $b (incl. uncommitted)"
            git -C "$r" diff __COLOR__ "$mb" | __PIPE__
        else
            git -C "$r" -c color.status=always status -sb
            git -C "$r" diff --cached --quiet || { h 32 staged; git -C "$r" diff --cached __COLOR__ | __PIPE__; }
            git -C "$r" diff --quiet || { h 33 unstaged; git -C "$r" diff __COLOR__ | __PIPE__; }
        fi'
    set preview (string replace -a -- __COLOR__ $color $preview | string replace -a -- __PIPE__ $pipe | string collect)

    # Start with dirty repos only (all repos if none are dirty)
    set -l prompt 'dirty> '
    set -l input (grep ● $list | string collect)
    if test -z "$input"
        set prompt 'repos> '
        set input (cat $list | string collect)
    end

    set -l header 'enter: cd · ctrl-a: all/dirty repos · ctrl-b: changes/vs base'
    set -l binds \
        "ctrl-a:transform:if [ \"\$FZF_PROMPT\" = 'dirty> ' ]; then echo 'change-prompt(repos> )+reload(cat $list)'; else echo 'change-prompt(dirty> )+reload(grep ● $list || true)'; fi" \
        'ctrl-b:transform:if [ "$FZF_PREVIEW_LABEL" = " vs base " ]; then echo "change-preview-label( changes )+refresh-preview"; else echo "change-preview-label( vs base )+refresh-preview"; fi'
    if type -q lazygit
        set header "$header · ctrl-l: lazygit"
        set -a binds 'ctrl-l:execute(lazygit -p {1})'
    end

    set -l sel (printf '%s\n' $input | fzf --ansi --reverse \
        --delimiter=\t --with-nth=2.. --with-shell='sh -c' \
        --prompt=$prompt --header=$header \
        --preview=$preview --preview-window=right:60%:wrap --preview-label=' changes ' \
        --bind=$binds)
    rm -f $list

    if test -n "$sel"
        cd (string split -f1 \t -- $sel)
    end
end
