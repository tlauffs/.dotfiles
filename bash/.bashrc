
# ~/.bashrc: executed by bash(1) for non-login shells.

# If not running interactively, exit.
case $- in
    *i*) ;;
      *) return;;
esac

# History settings
HISTCONTROL=ignoreboth
shopt -s histappend
HISTSIZE=1000
HISTFILESIZE=2000

# Update window size
shopt -s checkwinsize

# Enable color support for ls and add aliases
if [ -x /usr/bin/dircolors ]; then
    eval "$(dircolors -b ~/.dircolors)"
    alias ls='ls --color=auto'
    alias ll='ls -alF'
    alias la='ls -A'
    alias l='ls -CF'
fi

# Enable bash completion
if ! shopt -oq posix; then
  [ -f /usr/share/bash-completion/bash_completion ] && . /usr/share/bash-completion/bash_completion
fi

# hand over to fish, but not when bash was handed a command to run:
# herdr wraps terminal.open commands in `bash -ic '…' cmd…', and the
# exec would replace bash before the command ever starts.
case $- in
    *i*) [ -z "$1" ] && exec fish ;;
esac

# add .local/bin to path
export PATH="$HOME/.local/bin:$PATH"

# add npm to path
export PATH="${HOME}/.npm/global/bin:$PATH"
