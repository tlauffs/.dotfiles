-- Hyprland configuration (Lua)
-- Converted from the old hyprland.conf.
-- Docs: https://wiki.hypr.land/configuring/

-------------------
---- PROGRAMS ----
-------------------

local terminal    = "kitty"
local fileManager = "thunar"
local dmenu       = "rofi -show drun -show-icons"
local menu        = "rofi -show run"


------------------
---- AUTOSTART ----
------------------

hl.on("hyprland.start", function()
    hl.exec_cmd("dunst")
    hl.exec_cmd("nm-applet")
    hl.exec_cmd("systemctl --user start hyprpolkitagent")
    hl.exec_cmd("waybar")
    hl.exec_cmd("wl-paste --type text --watch cliphist store") -- Stores only text data
    -- NOTE: original config had a typo here ("whyprctl logsl-paste"); keeping it as-is.
    hl.exec_cmd("whyprctl logsl-paste --type image --watch cliphist store") -- Stores only image data
    hl.exec_cmd("awww-daemon")
    hl.exec_cmd("gammastep-indicator -l 52.03333:8.53333")

    -- requires: sudo pacman -Syu gnome-keyring libsecret (store passwords that require keyring system)
    hl.exec_cmd("dbus-update-activation-environment --systemd WAYLAND_DISPLAY XDG_CURRENT_DESKTOP")
    hl.exec_cmd("/usr/bin/gnome-keyring-daemon --start --components=secrets")
    -- NOTE: the original had `exec-once = services.gnome.gnome-keyring.enable = true;`
    -- which is Nix syntax, not a valid command, so it was dropped.

    hl.exec_cmd("~/.config/hypr/awww.sh")

    -- initial workspaces
    hl.exec_cmd("hyprctl dispatch workspace 9")
    hl.exec_cmd("hyprctl dispatch workspace 1")
end)


----------------
---- MONITORS ----
----------------

-- Fallback for any monitor that is not matched below
hl.monitor({
    output   = "",
    mode     = "preferred",
    position = "auto",
    scale    = 1.0,
})

-- Center
hl.monitor({
    output   = "desc:LG Electronics LG ULTRAGEAR 401NTRLCY198",
    mode     = "preferred",
    position = "1920x0",
    scale    = 1.0,
})

-- Right
hl.monitor({
    output   = "desc:iiyama Corporation PLG2488H 0",
    mode     = "preferred",
    position = "0x0",
    scale    = 1.0,
})

-- Mirror capture card to the main connected monitor
hl.monitor({
    output   = "desc:HJW HDMI TO USB 0x01348D1D",
    mode     = "preferred",
    position = "0x0",
    scale    = 1.0,
    mirror   = "DP-2",
})

-- Force workspaces 1-4 to LG UltraGear
for i = 1, 4 do
    hl.workspace_rule({
        workspace = tostring(i),
        monitor   = "desc:LG Electronics LG ULTRAGEAR 401NTRLCY198",
    })
end

-- Workspace 9 -> Iiyama (right)
hl.workspace_rule({
    workspace = "9",
    monitor   = "desc:iiyama Corporation PLG2488H 0",
})


-----------------------
---- LOOK AND FEEL ----
-----------------------

hl.config({
    general = {
        gaps_in     = 3,
        gaps_out    = 6,
        border_size = 1,
        layout      = "master",
        col = {
            inactive_border = "rgba(313244ff)",
            active_border   = "rgba(f38ba8ff)",
        },
    },

    decoration = {
        rounding       = 6,
        active_opacity = 1.0,
        blur = {
            enabled  = true,
            size     = 5,
            passes   = 2,
            vibrancy = 0.1696,
        },
    },

    master = {
        new_status = "master",
        mfact      = 0.50,
        new_on_top = true,
    },

    misc = {
        force_default_wallpaper  = 0,
        disable_splash_rendering = true,
        disable_hyprland_logo    = true,
    },

    input = {
        kb_layout     = "de",
        accel_profile = "flat",
        follow_mouse  = 2,
        touchpad = {
            natural_scroll      = true,
            clickfinger_behavior = true,
        },
    },

    animations = {
        enabled = true,
    },
})

-- Bezier curves
hl.curve("easeOutQuint",   { type = "bezier", points = { {0.23, 1},    {0.32, 1}    } })
hl.curve("easeInOutCubic", { type = "bezier", points = { {0.65, 0.05}, {0.36, 1}    } })
hl.curve("linear",         { type = "bezier", points = { {0, 0},       {1, 1}       } })
hl.curve("almostLinear",   { type = "bezier", points = { {0.5, 0.5},   {0.75, 1.0}  } })
hl.curve("quick",          { type = "bezier", points = { {0.15, 0},    {0.1, 1}     } })

-- Animations
hl.animation({ leaf = "global",        enabled = true, speed = 10,   bezier = "default" })
hl.animation({ leaf = "border",        enabled = true, speed = 5.39, bezier = "easeOutQuint" })
hl.animation({ leaf = "windows",       enabled = true, speed = 4.79, bezier = "easeOutQuint" })
hl.animation({ leaf = "windowsIn",     enabled = true, speed = 4.1,  bezier = "easeOutQuint", style = "popin 87%" })
hl.animation({ leaf = "windowsOut",    enabled = true, speed = 1.49, bezier = "linear",       style = "popin 87%" })
hl.animation({ leaf = "fadeIn",        enabled = true, speed = 1.73, bezier = "almostLinear" })
hl.animation({ leaf = "fadeOut",       enabled = true, speed = 1.46, bezier = "almostLinear" })
hl.animation({ leaf = "fade",          enabled = true, speed = 3.03, bezier = "quick" })
hl.animation({ leaf = "layers",        enabled = true, speed = 3.81, bezier = "easeOutQuint" })
hl.animation({ leaf = "layersIn",      enabled = true, speed = 4,    bezier = "easeOutQuint", style = "fade" })
hl.animation({ leaf = "layersOut",     enabled = true, speed = 1.5,  bezier = "linear",       style = "fade" })
hl.animation({ leaf = "fadeLayersIn",  enabled = true, speed = 1.79, bezier = "almostLinear" })
hl.animation({ leaf = "fadeLayersOut", enabled = true, speed = 1.39, bezier = "almostLinear" })
hl.animation({ leaf = "workspaces",    enabled = true, speed = 2,    bezier = "almostLinear" })
hl.animation({ leaf = "workspacesIn",  enabled = true, speed = 2,    bezier = "almostLinear" })
hl.animation({ leaf = "workspacesOut", enabled = true, speed = 2,    bezier = "almostLinear" })


---------------------
---- KEYBINDINGS ----
---------------------

local mainMod = "SUPER"

hl.bind(mainMod .. " + RETURN", hl.dsp.exec_cmd(terminal))
hl.bind(mainMod .. " + Q",      hl.dsp.window.close())
hl.bind(mainMod .. " + SHIFT + E", hl.dsp.exit())
hl.bind(mainMod .. " + SHIFT + F", hl.dsp.exec_cmd(fileManager))
hl.bind(mainMod .. " + B",      hl.dsp.window.float({ action = "toggle" }))
hl.bind(mainMod .. " + F",      hl.dsp.window.fullscreen({ action = "toggle" }))
hl.bind(mainMod .. " + D",      hl.dsp.exec_cmd(dmenu))
hl.bind(mainMod .. " + T",      hl.dsp.exec_cmd("~/.config/hypr/change_theme_rofi.sh"))

-- Screenshots
hl.bind("Print", hl.dsp.exec_cmd('grim -g "$(slurp -d)" ~/Pictures/Screenshots/$(date +%s).png && notify-send "📸 Screenshot saved!"'))
hl.bind(mainMod .. " + P", hl.dsp.exec_cmd('grim -g "$(slurp -d)" ~/Pictures/Screenshots/$(date +%s).png && notify-send "📸 Screenshot saved!"'))
hl.bind(mainMod .. " + SHIFT + P", hl.dsp.exec_cmd('grim ~/Pictures/Screenshots/$(date +%s).png && notify-send "📸 Screenshot saved!"'))

hl.bind(mainMod .. " + SHIFT + D", hl.dsp.exec_cmd(menu))
hl.bind(mainMod .. " + V", hl.dsp.exec_cmd("~/.config/hypr/clip_rofi.sh"))

hl.bind(mainMod .. " + W", hl.dsp.exec_cmd("~/.config/hypr/awww.sh"))
hl.bind(mainMod .. " + SHIFT + W", function()
    hl.exec_cmd("pkill waybar")
    hl.exec_cmd("waybar")
end)
hl.bind(mainMod .. " + Z", hl.dsp.exec_cmd("hyprlock"))

-- Change focus
hl.bind(mainMod .. " + J", hl.dsp.focus({ direction = "down" }))
hl.bind(mainMod .. " + K", hl.dsp.focus({ direction = "up" }))
hl.bind(mainMod .. " + H", hl.dsp.layout("swapwithmaster"))
hl.bind(mainMod .. " + L", hl.dsp.layout("focusmaster"))
hl.bind(mainMod .. " + SHIFT + Tab", hl.dsp.window.cycle_next())

-- Workspaces
for i = 1, 9 do
    hl.bind(mainMod .. " + " .. i,         hl.dsp.focus({ workspace = i }))
    hl.bind(mainMod .. " + SHIFT + " .. i, hl.dsp.window.move({ workspace = i }))
end

-- Cycle master window layouts
hl.bind(mainMod .. " + O", hl.dsp.layout("orientationcycle left top"))

-- Resize windows
hl.bind(mainMod .. " + SHIFT + L", hl.dsp.window.resize({ x = 50,  y = 0,  relative = true }))
hl.bind(mainMod .. " + SHIFT + H", hl.dsp.window.resize({ x = -50, y = 0,  relative = true }))
hl.bind(mainMod .. " + SHIFT + K", hl.dsp.window.resize({ x = 0,   y = -50, relative = true }))
hl.bind(mainMod .. " + SHIFT + J", hl.dsp.window.resize({ x = 0,   y = 50, relative = true }))

-- Brightness & Volume
hl.bind("XF86AudioRaiseVolume", hl.dsp.exec_cmd("wpctl set-volume -l 1.4 @DEFAULT_AUDIO_SINK@ 5%+"))
hl.bind("XF86AudioLowerVolume", hl.dsp.exec_cmd("wpctl set-volume -l 1.4 @DEFAULT_AUDIO_SINK@ 5%-"))
hl.bind("XF86AudioMute",        hl.dsp.exec_cmd("wpctl set-mute @DEFAULT_AUDIO_SINK@ toggle"))
hl.bind("XF86MonBrightnessDown", hl.dsp.exec_cmd("brightnessctl s 10%-"))
hl.bind("XF86MonBrightnessUp",   hl.dsp.exec_cmd("brightnessctl s +10%"))

-- Roll previous master window
hl.bind(mainMod .. " + Tab", hl.dsp.layout("rollprev"), { release = true })

-- Mouse bindings
hl.bind(mainMod .. " + mouse:272", hl.dsp.window.drag(),   { mouse = true })
hl.bind(mainMod .. " + mouse:273", hl.dsp.window.resize(), { mouse = true })

-- Disable laptop monitor on lid closed
hl.bind("switch:on:Lid Switch",  hl.dsp.exec_cmd('hyprctl keyword monitor "eDP-1, disable"'),                   { locked = true })
hl.bind("switch:off:Lid Switch", hl.dsp.exec_cmd('hyprctl keyword monitor "eDP-1, 1920x1080, 0x0, 1"'),         { locked = true })


--------------------------------
---- WINDOWS AND WORKSPACES ----
--------------------------------

-- Kitty opacity
hl.window_rule({
    name  = "kitty-opacity",
    match = { class = "^(kitty)$" },
    opacity = "1.0 0.9",
})

-- Application workspaces
hl.window_rule({
    name  = "vivaldi-workspace",
    match = { class = "^(Vivaldi-stable)$" },
    workspace = "1",
})
hl.window_rule({
    name  = "firefox-workspace",
    match = { class = "^(firefox)$" },
    workspace = "1",
})
hl.window_rule({
    name  = "zen-workspace",
    match = { class = "^(zen)$" },
    workspace = "1",
})
hl.window_rule({
    name  = "kitty-workspace",
    match = { class = "^(kitty)$" },
    workspace = "2",
})
hl.window_rule({
    name  = "steam-workspace",
    match = { class = "^(steam)$" },
    workspace = "3",
})

-- Ignore maximize requests from apps (was commented out in the old config)
-- hl.window_rule({
--     name  = "suppress-maximize-events",
--     match = { class = ".*" },
--     suppress_event = "maximize",
-- })

-- Fix some dragging issues with XWayland (was commented out in the old config)
-- hl.window_rule({
--     name  = "fix-xwayland-drags",
--     match = {
--         class      = "^$",
--         title      = "^$",
--         xwayland   = true,
--         float      = true,
--         fullscreen = false,
--         pin        = false,
--     },
--     no_focus = true,
-- })
