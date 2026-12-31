# .dotfiles

## Updating
To update the dotfiles pull this repo including its submodules:
```
git submodule update --init --recursive
git submodule update --recursive
git pull --recurse-submodules
```
## GNU Stow (Manage .dotfiles/Symlinks)
- install (apt): sudo apt install stow build-essential
- symlink all dotfiles: `stow fastfetch fish kitty nvim scripts tmux wallpapers gtk herdr herdr-app pi`
- for `herdr-app` on a fresh machine (stowed `herdr-nvim` needs real mod dirs for its `.cache`): `mkdir -p ~/.config/herdr-app/mods/herdr-nvim/bin ~/.config/herdr-app/mods/herdr-nvim-header && stow --no-folding herdr-app`
- cleanup all symlinks : `stow -D .` 

## Install
- Run setup script
```
deb: sudo ./install/setup_deb.sh
arch: sudo ./install/setup_arch.sh
```
- restart terminal (to start nix) then run
```
nix-channel --add https://nixos.org/channels/nixpkgs-unstable nixpkgs
nix-channel --update
chmod +x ./install/install_nix_pkgs.sh
./install/install_nix_pkgs.sh
```
- symlink dotfiles
```
stow fastfetch fish nvim scripts tmux herdr herdr-app pi
```
- optinally replace bashrc with ./bash/.bashrc or
```
rm ~/.bashrc
stow bash
```
### Install Hyprland
```
arch: sudo ./install/setup_hyprland_arch.sh
```
- symlink dotfiles
```
stow kitty wallpapers gtk waybar dunst rofi
mv ~/.config/hypr/hyprland.lua ~/.config/hypr/hyprland_template.lua
stow hyprland
```

otherwise list of packages:

## Packages 
### Required Packages
- stow
- git
- gnumake
- nvim
- fish
- tmux
- starship
- fastfetch
- zoxide
- ripgrep
- fzf
- unzip
- gcc
- herdr
- herdr-app (desktop app; `herdr-theme` switches its theme)

### Other Packages
- just
- nodejs
- bat
- btop
- yazi
- docker
- docker-compose
- lazydocker

### Desktop Packages
- hyprland
- kitty
- cliphist
- rofi-wayland
- waybar
- dunst
 
