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
        echo "keys:  ctrl-a all/dirty repos · ctrl-o changes/vs base branch · ctrl-s side-by-side · ctrl-d/u scroll preview · ctrl-l lazygit · esc cancel"
        return 0
    end
    if not type -q fzf
        echo "gitf: fzf is required" >&2
        return 1
    end
    set -l root (path resolve -- $argv[1] .)[1]
    if not test -d $root
        echo "gitf: not a directory: $root" >&2
        return 1
    end

    # Repos = dirs containing .git (dir or file: worktrees, submodules), depth <= 4
    set -l skip node_modules vendor .terraform dist build .cache
    set -l repos
    if type -q fd
        set repos (fd -HI --max-depth 5 --prune --glob --exclude={$skip} .git $root | path dirname)
    else
        set -l prune (printf -- '-o\n-name\n%s\n' $skip)[2..]
        set repos (find $root -maxdepth 5 \( $prune \) -prune -o -name .git -prune -print | path dirname)
    end
    if not set -q repos[1]
        echo "gitf: no git repos found under $root" >&2
        return 1
    end

    # One line per repo, dirty first: <abs path> TAB <● rel-path branch ↑ahead ↓behind ~changed ?untracked>
    set -l awkprog '
        /^# branch.head / { b = $3 }
        /^# branch.ab /   { a = substr($3, 2) + 0; bh = substr($4, 2) + 0 }
        /^[12u] /         { c++ }
        /^\? /            { u++ }
        END {
            s = "\033[36m" b "\033[0m"
            if (a)  s = s " \033[32m↑" a "\033[0m"
            if (bh) s = s " \033[31m↓" bh "\033[0m"
            if (c)  s = s " \033[33m~" c "\033[0m"
            if (u)  s = s " \033[35m?" u "\033[0m"
            rel = (r == root) ? "." : substr(r, length(root) + 2)
            printf "%d\t%s\t%s %-40s %s\n", !(c || u), r, (c || u) ? "\033[31m●\033[0m" : " ", rel, s
        }'
    set -l list (mktemp)
    printf '%s\0' $repos | GITF_ROOT=$root GITF_AWK=$awkprog xargs -0 -n1 -P8 sh -c \
        'git -C "$1" status --porcelain=v2 --branch 2>/dev/null | awk -v r="$1" -v root="$GITF_ROOT" "$GITF_AWK"' _ \
        | sort -t\t -k1,1n -k2,2 | cut -f2- >$list

    # Preview state lives in the preview label:
    #   " changes "  = status + staged + unstaged
    #   " vs base "  = commits + diff since merge-base with origin/HEAD (or main/master)
    #   "· side-by-side" suffix = delta side-by-side
    set -l preview 'r={1}
        h() { printf "\n\033[1;%sm── %s ──\033[0m\n" "$1" "$2"; }
        case "$FZF_PREVIEW_LABEL" in *side-by-side*) sbs=--side-by-side;; *) sbs=;; esac
        d() { git -C "$r" diff --color=always "$@" | if command -v delta >/dev/null; then
            delta --paging=never --width=$FZF_PREVIEW_COLUMNS --line-numbers $sbs \
                --syntax-theme=ansi --diff-so-fancy --hyperlinks; else cat; fi; }
        if case "$FZF_PREVIEW_LABEL" in *base*) true;; *) false;; esac; then
            b=$(git -C "$r" symbolic-ref -q --short refs/remotes/origin/HEAD)
            for c in origin/main origin/master main master; do
                [ -z "$b" ] && git -C "$r" rev-parse -q --verify "$c" >/dev/null && b=$c
            done
            mb=$(git -C "$r" merge-base "$b" HEAD 2>/dev/null) || { echo "no base branch found (origin/HEAD, main, master)"; exit; }
            h 36 "commits since $b"; git -C "$r" log --oneline --color=always "$mb..HEAD"
            h 36 "diff vs $b (incl. uncommitted)"; d "$mb"
        else
            git -C "$r" -c color.status=always status -sb
            git -C "$r" diff --cached --quiet || { h 32 staged; d --cached; }
            git -C "$r" diff --quiet || { h 33 unstaged; d; }
        fi'

    # List shown for the current prompt; start dirty-only unless nothing is dirty
    set -l show "if [ \"\$FZF_PROMPT\" = 'dirty> ' ]; then grep ● $list; else cat $list; fi"
    set -l prompt 'dirty> '
    grep -q ● $list; or set prompt 'repos> '

    set -l header 'enter: cd · ctrl-a: all/dirty repos · ctrl-o: changes/vs base · ctrl-s: side-by-side · ctrl-d/u: scroll preview'
    set -l binds "start:reload:$show" \
        "ctrl-a:transform-prompt([ \"\$FZF_PROMPT\" = 'dirty> ' ] && echo 'repos> ' || echo 'dirty> ')+reload:$show" \
        'ctrl-o:transform-preview-label(echo "$FZF_PREVIEW_LABEL" | sed "s/changes/vs base/;t;s/vs base/changes/")+refresh-preview' \
        'ctrl-s:transform-preview-label(echo "$FZF_PREVIEW_LABEL" | sed "s/ · side-by-side//;t;s/ \$/ · side-by-side /")+refresh-preview' \
        'preview-scroll-up:preview-up+preview-up+preview-up+preview-up+preview-up' \
        'preview-scroll-down:preview-down+preview-down+preview-down+preview-down+preview-down' \
        'ctrl-d:preview-half-page-down' 'ctrl-u:preview-half-page-up'
    if type -q lazygit
        set header "$header · ctrl-l: lazygit"
        set -a binds 'ctrl-l:execute(lazygit -p {1})'
    end

    set -l sel (fzf --ansi --reverse --delimiter=\t --with-nth=2.. --with-shell='sh -c' \
        --prompt=$prompt --header=$header --bind=$binds \
        --preview=$preview --preview-window=right:65%:wrap --preview-label=' changes ' </dev/null)
    rm -f $list
    if test -n "$sel"
        cd (string split -f1 \t -- $sel)
    end
end
