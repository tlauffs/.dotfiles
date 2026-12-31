import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { closeOverlay, focused, hc, layout, nextCommand, props, run, theme } from "herdr";

// Mirrors ~/.tmux.conf: o/p split, q close, H/J/K/L resize (repeatable, like
// tmux's bind -r), h and s open the jump picker (tmux's choose-tree muscle
// memory), [ (tmux's copy-mode key) opens the copy-mode mod. Plus b and g
// (no tmux equivalents) toggle the sidebar and the git changes panel. The tmux-prefix defaults (c % " x n z d) stay alongside them.
// Only repeatable actions start a timer: the first key after Ctrl+B can take
// as long as you'd like.
const REPEAT_MS = 500;

// panel-body is a stack (files | changes) inside the hideable panel, so a plain
// layout.toggle only flips which panel shows. These open the requested panel
// (or close it when that one is already showing) — the tabs mod's button logic.
function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function togglePanel(id) {
  const root = layout();
  const panel = find(root, "panel"), body = find(root, "panel-body");
  const on = panel && !panel.hidden && body?.active === id;
  if (on) run("layout.hide", { id: "panel" });
  else {
    run("layout.select", { stack: "panel-body", child: id });
    run("layout.show", { id: "panel" });
  }
}
const BINDINGS = [
  ["c", "New tab", "tab.new"],
  ["o", "Split right", "pane.split", { direction: "right" }],
  ["%", "Split right", "pane.split", { direction: "right" }],
  ["p", "Split down", "pane.split", { direction: "down" }],
  ['"', "Split down", "pane.split", { direction: "down" }],
  ["q", "Close pane", "pane.close"],
  ["x", "Close pane", "pane.close"],
  ["n", "Next tab", "tab.next"],
  ["h", "Jump to a space, worktree, tab or agent", "mod.open", { name: "better-picker" }],
  ["s", "Jump to a space, worktree, tab or agent", "mod.open", { name: "better-picker" }],
  ["[", "Copy mode (nvim over the scrollback)", "mod.open", { name: "copy-mode" }],
  ["H", "Resize left", "pane.resize", { direction: "left" }, true],
  ["J", "Resize down", "pane.resize", { direction: "down" }, true],
  ["K", "Resize up", "pane.resize", { direction: "up" }, true],
  ["L", "Resize right", "pane.resize", { direction: "right" }, true],
  ["j", "Focus down", "pane.go", { direction: "down" }, true],
  ["k", "Focus up", "pane.go", { direction: "up" }, true],
  ["l", "Focus right", "pane.go", { direction: "right" }, true],
  ["left", "Focus left", "pane.go", { direction: "left" }, true],
  ["down", "Focus down", "pane.go", { direction: "down" }, true],
  ["up", "Focus up", "pane.go", { direction: "up" }, true],
  ["right", "Focus right", "pane.go", { direction: "right" }, true],
  ["z", "Zoom pane", "pane.zoom"],
  ["d", "Minimize window", "window.minimize"],
  ["b", "Toggle sidebar", "layout.toggle", { id: "sidebar" }],
  ["g", "Toggle changes panel", () => togglePanel("changes")],
  ["w", "Worktree hub (list, open, new, remove, prune)", "mod.open", { name: "wt" }],
  ...Array.from({ length: 10 }, (_, i) => [String(i), `Tab ${i === 0 ? 10 : i}`, "tab.select", { index: i === 0 ? 10 : i }]),
];

function forwardKey(e, key) {
  if (["enter", "tab", "backspace", "left", "right", "up", "down", "space"].includes(e.key)) return e.key;
  if (key === " ") return "space";
  if (/^[A-Z]$/.test(key)) return `shift+${key.toLowerCase()}`;
  if (key.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789`\\[],=-.';/".includes(key)) return key === "\\" ? "backslash" : key;
  return null;
}

export default class TmuxPrefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.repeat = false;
    this.generation = 0;
    this.all = false;
    // The mod-specific key binding beats the global opener while we're open.
    cx.spawn(async (cx) => {
      for (;;) {
        await nextCommand();
        this.sendPrefix(cx);
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  send(key, cx) {
    this.generation++;
    const terminal = focused()?.terminal;
    if (!terminal) return this.dismiss();
    // hc starts its subprocess at the call, before closing cancels this view's tasks.
    const pending = hc(["keys", terminal, key]);
    cx.spawn(async () => {
      const result = await pending;
      if (result.code !== 0) console.log(`tmux-prefix: ${result.stderr}`);
    });
    this.dismiss();
  }

  sendPrefix(cx) {
    this.send("ctrl+b", cx);
  }

  key(e, cx) {
    cx.stop_propagation();
    const m = e.modifiers;
    if (e.key === "escape") return this.dismiss();
    if (m.control && e.key === "b") return this.sendPrefix(cx);
    const plain = !m.control && !m.alt && !m.platform;
    const key = plain ? (e.key_char ?? (m.shift && e.key.length === 1 ? e.key.toUpperCase() : e.key)) : e.key;
    if (plain && key === "?") {
      this.all = !this.all;
      this.repeat = false;
      this.generation++;
      cx.notify();
      return;
    }
    const binding = plain && BINDINGS.find((b) => b[0] === key);
    if (!binding) {
      const forwarded = this.repeat && plain && forwardKey(e, key);
      if (forwarded) return this.send(forwarded, cx);
      return this.dismiss();
    }
    const [, , command, args = {}, repeatable = false] = binding;
    if (!repeatable) this.dismiss();
    if (typeof command === "function") command();
    else run(command, args);
    if (repeatable) {
      this.repeat = true;
      const generation = ++this.generation;
      cx.timer.after(REPEAT_MS, () => {
        if (this.generation === generation) this.dismiss();
      });
      cx.notify();
    }
  }

  render() {
    const t = theme();
    // Default is a slim, quiet strip: muted ink, dim hint, 60% opacity, and
    // mod.json's frame "none" drops the border/shadow — fast Ctrl+B pane/tab
    // switching barely registers it. `?` expands the full binding list at full
    // strength when the person wants to look something up.
    const all = this.all;
    const rows = all ? BINDINGS : BINDINGS.filter(([key]) => !["left", "right", "up", "down"].includes(key) && !/^\d$/.test(key));
    let v = v_flex().id("tmux-prefix").track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .p(all ? 14 : 4).gap(8).bg(t.popover).rounded(8).text_color(t.foreground).text_size(all ? 12 : 11).opacity(all ? 1 : 0.6)
      .child(h_flex().justify_between().child(div().text_color(t.muted).child(this.repeat ? `Repeat · ${REPEAT_MS} ms` : "Ctrl+B · waiting for a key"))
        .child(div().text_color(t.dim).child(all ? "Esc cancel · ^B send prefix" : "? bindings · Esc cancel")));
    if (all) {
      v = v
        .child(v_flex().h(280).min_h(0).overflow_y_scrollbar().children(rows.map(([key, label, , , repeatable]) =>
          h_flex().h(20).flex_none().items_center().gap(12).child(div().w(40).text_color(t.accent).child(key))
            .child(div().flex_1().child(label)).child(div().text_color(t.dim).child(repeatable ? "repeat" : "")))))
        .child(div().text_color(t.muted).child("0–9 tabs (0 = 10) · arrows focus · ? collapse"));
    }
    return v;
  }
}
