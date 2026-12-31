// herdr-app/vendor/herdr-nvim/herdr-nvim/main.js
import { View, div as div7 } from "gpui-kit";
import { closeOverlay as closeOverlay4, layout as layout3, props as props4, run as run5 } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/lib.js
import { exec as exec2, focused as focused2, notify as notify2, watchFolder } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/card.js
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome as appHome2, closeOverlay, home, openOverlay, props, readTextFile as readTextFile2, run, setShared as setShared2, shared as shared2, theme } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/ops.js
import { exec, focused, notify, readTextFile, setShared, shared, window as window2 } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/path.js
import { appHome, window } from "herdr";
var windows = () => window()?.platform === "windows";
function bin() {
  return windows() ? `${appHome()}\\mods\\herdr-nvim\\bin\\herdr-nvim.exe` : `${appHome()}/mods/herdr-nvim/bin/herdr-nvim`;
}
var ROOT_WINDOWS = /^(?:[A-Za-z]:|\/\/[^/]+\/[^/]+)?\//;
var rootOf = (path) => (windows() ? ROOT_WINDOWS.exec(path)?.[0] : path.startsWith("/") ? "/" : null) ?? "";
var slashes = (path) => windows() ? path.replace(/\\/g, "/") : path;
function canonical(path) {
  if (!path || !windows()) return path;
  const p = slashes(path.replace(/^\\\\\?\\UNC\\/i, "\\\\").replace(/^\\\\\?\\/, "")).replace(/^[a-z]:/, (d) => d.toUpperCase());
  if (/^[A-Z]:$/.test(p)) return `${p}/`;
  const trimmed = p.replace(/\/+$/, "");
  return rootOf(`${trimmed}/`) === `${trimmed}/` ? `${trimmed}/` : trimmed;
}
function key(path) {
  if (!windows()) return path;
  return path.replace(/./gsu, (c) => {
    const lower = c.toLowerCase();
    return lower.length === c.length ? lower : c;
  });
}
function same(a, b) {
  return a === b || Boolean(a && b) && key(a) === key(b);
}
function inside(path, root) {
  const p = key(path), r = key(root);
  return p === r || p.startsWith(r.endsWith("/") ? r : `${r}/`);
}
function relative(path, root) {
  if (!inside(path, root)) return null;
  return same(path, root) ? "" : path.slice(root.endsWith("/") ? root.length : root.length + 1);
}
function dirname(path) {
  const root = rootOf(path);
  const cut = path.lastIndexOf("/");
  return cut < root.length ? root || path : path.slice(0, cut);
}
function basename(path) {
  return rootOf(path) === path ? path : path.slice(path.lastIndexOf("/") + 1);
}
function child(dir, name) {
  return dir.endsWith("/") ? dir + name : `${dir}/${name}`;
}
function join(dir, name) {
  const root = rootOf(dir) || "/";
  const parts = [];
  for (const part of `${dir.slice(root.length)}/${slashes(name)}`.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return root + parts.join("/");
}
function namesFolder(name) {
  return /\/$/.test(slashes(name));
}
function native(path) {
  return windows() ? path.replace(/\//g, "\\") : path;
}
function tilde(path, home3) {
  const rest = home3 ? relative(path, home3) : null;
  return rest === null ? path : rest ? `~/${rest}` : "~";
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/ops.js
function tabOf(place3) {
  return { space: place3.space ?? focused()?.space, tab: place3.tab, terminal: null, pane: null };
}
var request = {
  defaults: () => ({ op: "defaults" }),
  // A name ending in / (or \ on Windows) is a folder.
  create: (dir, name) => ({ op: "create", path: join(dir, name), folder: namesFolder(name) }),
  rename: (from, to) => ({ op: "rename", path: from, to }),
  copy: (from, to) => ({ op: "copy", path: from, to }),
  move: (paths, dir) => ({ op: "move", paths, dir }),
  copyInto: (paths, dir) => ({ op: "copy_into", paths, dir }),
  delete: (paths) => ({ op: "delete", paths }),
  yank: (paths) => ({ op: "yank", paths }),
  paste: (dir) => ({ op: "paste", dir })
};
function requestFor(action, value) {
  const v = value.trim();
  if (action.type === "create") return request.create(action.dir, v);
  if (action.type === "rename") return request.rename(action.from, join(action.base, v));
  if (action.type === "copy") return request.copy(action.from, join(action.base, v));
  return action.request;
}
function pathsOf(r) {
  return [r.path, r.to, r.dir, ...r.paths ?? []].filter(Boolean);
}
async function fsOp(place3, request2, opts = {}) {
  const out = await nvim("fs", [JSON.stringify({ root: place3.cwd, ...request2 })], tabOf(place3), opts);
  return out === null ? null : JSON.parse(out);
}
async function findFiles(root, query) {
  const r = await exec(bin(), ["app-find", "--root", root, "--query", query]).catch(() => null);
  return r?.code === 0 ? JSON.parse(r.stdout).paths : [];
}
async function current(place3) {
  const out = await nvim("app-current", [], tabOf(place3));
  if (out === null) return { file: null, watch: null };
  const now = JSON.parse(out);
  return { ...now, file: canonical(now.file), watch: canonical(now.watch), tab_root: canonical(now.tab_root) };
}
var config = null;
async function appConfig() {
  const text = config?.path ? await readTextFile(config.path).catch(() => null) : void 0;
  if (config && text === config.text) return config;
  const r = await exec(bin(), ["app-config"]).catch(() => null);
  let out = {};
  try {
    out = r?.code === 0 ? JSON.parse(r.stdout) : {};
  } catch {
  }
  const tree = out.tree ?? "native";
  const path = out.config ?? null;
  const read = { path, tree, tree_key: out.tree_key ?? "<leader>e", across: out.across ?? "down", beside: out.beside ?? "right", text: path ? await readTextFile(path).catch(() => null) : void 0 };
  config = r?.code === 0 ? read : null;
  if (shared("herdr-nvim.tree") !== tree) setShared("herdr-nvim.tree", tree);
  return read;
}
async function treeMode() {
  return (await appConfig()).tree;
}
var OPENERS = { windows: "explorer.exe", linux: "xdg-open", macos: "open" };
async function systemOpen(path) {
  const opener = OPENERS[window2()?.platform] ?? OPENERS.macos;
  const r = await exec(opener, [native(path)]).catch((e) => ({ code: -1, stderr: String(e) }));
  if (windows() ? r.code === -1 : r.code !== 0) notify({ title: "Cannot open", body: r.stderr || path, level: "error" });
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/card.js
var OPENED = "herdr-nvim.card-at";
var SEEN = "herdr-nvim.welcomed";
function openCard(card) {
  if (card.kind === "nvim") {
    if (Date.now() - (shared2(OPENED) || 0) < 3e3) return;
    setShared2(OPENED, Date.now());
  }
  openOverlay({ mod: "herdr-nvim", kind: "dialog", width: 520, props: { card } });
}
function keyFor(keys, command) {
  for (const section of Object.values(keys ?? {})) {
    if (!section || typeof section !== "object") continue;
    const hit = Object.entries(section).find(([, bound]) => bound === command);
    if (hit) return hit[0];
  }
  return null;
}
function welcomeRows(keys, config2) {
  const nvimTree = config2.tree === "nvim";
  const rows = [
    [keyFor(keys, "mod.open:herdr-nvim"), nvimTree ? "open or close nvim" : "open or close the tree and nvim"],
    [keyFor(keys, "herdr-nvim.pick"), "open a file the agent touched"]
  ];
  if (!nvimTree) {
    rows.push([keyFor(keys, "herdr-nvim.reveal"), "jump into the tree"]);
    if (config2.tree_key) rows.push([config2.tree_key, "show or hide the tree"]);
    rows.push(["?", "all tree keys"]);
  }
  return rows.filter(([key2]) => key2);
}
var keysFile = () => child(canonical(appHome2()), "keys.json");
async function readKeys() {
  const text = await readTextFile2(keysFile()).catch(() => null);
  try {
    return JSON.parse(text ?? "{}");
  } catch {
    return {};
  }
}
var shown = (path) => tilde(canonical(path), canonical(home()));
async function welcome({ again = false } = {}) {
  if (shared2(SEEN) === true && !again) return;
  setShared2(SEEN, true);
  const keys = await readKeys();
  const config2 = await appConfig().catch(() => ({ tree: "native" }));
  openCard({ kind: "welcome", rows: welcomeRows(keys, config2), config: config2.path ?? "~/.config/herdr-nvim/config.toml" });
}
function installHint(keys) {
  const how = windows() ? "Install opens a terminal tab that installs Neovim's own release into ~/.local/share/herdr-nvim/nvim, no admin." : "Install opens a terminal tab that installs it: with Homebrew (brew install neovim), else Neovim's own release into ~/.local/share/herdr-nvim/nvim, no sudo.";
  const open = keyFor(keys, "mod.open:herdr-nvim");
  return `${how} ${open ? `Then press ${open} again.` : "Then open nvim again."}`;
}
var Card = class {
  constructor(cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.keys = {};
    if (props().card.kind === "nvim") {
      cx.spawn(async (cx2) => {
        this.keys = await readKeys();
        cx2.notify();
      });
    }
  }
  close() {
    closeOverlay(props().overlay);
  }
  // The main button: Install, or Got it.
  submit() {
    const card = props().card;
    this.close();
    if (card.kind === "nvim") {
      run("terminal.open", {
        argv: [bin(), "app-install-nvim", "--pause"],
        place: "tab",
        name: "Install Neovim"
      });
    }
  }
  render() {
    const card = props().card, t = theme();
    const button = (id, label, primary, onClick) => h_flex().id(id).h(32).px(14).items_center().rounded(8).border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised).text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5).cursor_pointer().hover((s) => s.opacity(0.88)).on_click(onClick).child(label);
    const mono = (text) => div().text_color(t.accent).font_family("JetBrains Mono").child(text);
    const shell = v_flex().id("herdr-nvim-card").track_focus(this.handle).on_key_down((e, cx) => {
      if (e.key === "escape") this.close();
      else if (e.key === "enter") this.submit();
      else return;
      cx.stop_propagation();
    }).w_full().p(18).gap(10).bg(t.popover).text_color(t.foreground).text_size(13);
    const title = (text) => h_flex().items_center().child(div().flex_1().text_size(15).font_semibold().child(text)).child(div().text_size(11).text_color(t.dim).child("Esc"));
    if (card.kind === "nvim") {
      const what = card.found ? `\`${card.bin}\` is Neovim ${card.found}` : `\`${card.bin}\` was not found`;
      return shell.child(title(`Neovim ${card.need ?? "0.10"} or newer is needed`)).child(div().text_color(t.muted).child(`herdr-nvim runs each tab's nvim with it, and ${what}.`)).child(div().text_size(11.5).text_color(t.dim).child(installHint(this.keys))).child(h_flex().pt(8).gap(8).justify_end().child(button("card-cancel", "Not now", false, () => this.close())).child(button("card-install", "Install Neovim", true, () => this.submit())));
    }
    return shell.child(title("nvim is ready")).child(v_flex().gap(6).pt(4).children(card.rows.map(([key2, what]) => h_flex().gap(12).child(div().w(110).flex_none().child(mono(key2))).child(div().flex_1().min_w(0).child(what))))).child(div().pt(4).text_size(11.5).text_color(t.dim).child(
      `Keys: ${shown(keysFile())} \xB7 Settings: ${shown(card.config)}`
    )).child(h_flex().pt(8).justify_end().child(button("card-ok", "Got it", true, () => this.submit())));
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/lib.js
async function changesIn(dir) {
  return (await watchFolder(dir)).map(canonical);
}
function place(f = focused2()) {
  if (!f?.space || !f?.tab) return null;
  return { space: f.space, tab: f.tab, terminal: f.terminal ?? null, pane: f.pane ?? null };
}
function context() {
  const p = place();
  return p && JSON.stringify(p);
}
function noticeIn(stdout) {
  let notice = null;
  try {
    notice = JSON.parse(stdout)?.notice;
  } catch {
  }
  if (notice) notify2({ title: "herdr-nvim", body: notice, level: "warning", timeout: 15e3 });
}
async function nvim(command, args = [], tab = null, { quiet = false } = {}) {
  const ctx = tab ? JSON.stringify(tab) : context();
  if (!ctx) {
    notify2({ title: "herdr-nvim", body: "Open a tab first.", level: "warning" });
    return null;
  }
  try {
    const r = await exec2(bin(), [command, ...args, "--ctx", ctx]);
    if (r.code === 0) {
      noticeIn(r.stdout);
      return r.stdout;
    }
    if (r.code === 3) {
      let missing = null;
      try {
        missing = JSON.parse(r.stdout).nvim_missing;
      } catch {
      }
      if (missing) {
        if (!quiet) openCard({ kind: "nvim", ...missing });
        return null;
      }
    }
    notify2({ title: `herdr-nvim ${command} failed`, body: (r.stderr || r.stdout).trim().slice(-400), level: "error" });
  } catch (e) {
    notify2({ title: "herdr-nvim is not installed here", body: `${bin()}: ${e}`, level: "error" });
  }
  return null;
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/panel.js
import { panes, run as run2, setShared as setShared3, shared as shared3, terminals } from "herdr";
function filesButton(on) {
  const panels = shared3("workspace.panels") ?? ["files", "changes"];
  const took = shared3("herdr-nvim.files-button-off") === true;
  if (!on && panels.includes("files")) {
    setShared3("herdr-nvim.files-button-off", true);
    setShared3("workspace.panels", panels.filter((p) => p !== "files"));
  } else if (on && took) {
    if (!panels.includes("files")) setShared3("workspace.panels", ["files", ...panels]);
    setShared3("herdr-nvim.files-button-off", false);
  }
}
function slotPath(node, trail = []) {
  if (!node) return null;
  const here = [...trail, node];
  if (node.content?.mod === "herdr-nvim" && node.content?.props?.role !== "sync") return here;
  for (const child2 of node.children ?? []) {
    const found = slotPath(child2, here);
    if (found) return found;
  }
  return null;
}
function panelState(root) {
  const path = slotPath(root);
  if (!path) return null;
  const at = path.findLastIndex((node) => node.type === "stack");
  const stack = path[at], slot = path[path.length - 1];
  const panel = at > 0 ? path[at - 1] : slot;
  const shown3 = path.slice(0, Math.max(at, 0) + 1).every((node) => !node.hidden) && !slot.hidden;
  return {
    stack: stack?.id ?? null,
    slot: slot.id,
    panel: panel.id,
    files: shown3 && (!stack || stack.active === slot.id),
    other: shown3 && Boolean(stack) && stack.active !== slot.id
  };
}
function showFiles(p) {
  if (p.stack) run2("layout.select", { stack: p.stack, child: p.slot });
  run2("layout.show", { id: p.panel });
}
function hidePanel(p) {
  run2("layout.hide", { id: p.panel });
}
function nvimTerminals(tab) {
  return terminals().filter((t) => t.state === "live" && t.labels?.["herdr-nvim.sidebar"] === tab).map((t) => t.address);
}
function nvimPanes(tab) {
  const shown3 = new Set(panes().map((p) => p.terminal));
  return nvimTerminals(tab).filter((t) => shown3.has(t));
}
function unhideNvim(tab) {
  const terminal = nvimPanes(tab)[0];
  const place3 = (terminal && panes().find((p) => p.terminal === terminal)?.pane) ?? previewPane(tab);
  const zoomed = panes().find((p) => p.tab === tab && p.zoomed);
  if (!place3 || !zoomed || zoomed.pane === place3) return false;
  run2("pane.zoom", { pane: zoomed.pane });
  run2("pane.focus", { pane: place3 });
  return true;
}
function parkedNvim(tab) {
  const shown3 = new Set(panes().map((p) => p.terminal));
  return nvimTerminals(tab).find((t) => !shown3.has(t)) ?? null;
}
function ownPanes(tab) {
  const nvims = new Set(nvimTerminals(tab));
  return panes().filter((p) => p.tab === tab && !nvims.has(p.terminal) && p.mod !== "herdr-nvim");
}
function ended(address) {
  return terminals().some((t) => t.address === address && t.state !== "live");
}
function previewPane(tab) {
  return panes().find((p) => p.tab === tab && p.terminal === null && p.mod === "herdr-nvim")?.pane ?? null;
}
function goToTree(terminal) {
  run2("pane.focus", { terminal });
  run2("pane.go", { direction: "right" });
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/dialog.js
import { div as div2 } from "gpui-kit";
import { v_flex as v_flex2, h_flex as h_flex2, InputState, Input } from "gpui-base";
import { closeOverlay as closeOverlay2, openOverlay as openOverlay2, props as props2, setShared as setShared4, shared as shared4, theme as theme2 } from "herdr";
function openDialog(spec) {
  openOverlay2({ mod: "herdr-nvim", kind: "dialog", width: 460, props: { dialog: spec } });
}
var Dialog = class {
  constructor(cx) {
    const d = props2().dialog;
    this.handle = cx.focus_handle();
    if (d.kind === "input") {
      this.input = InputState.new({ value: d.value ?? "" });
      this.input.on("submit", (_e, cx2) => this.submit(cx2));
      this.input.focus();
    } else {
      this.handle.focus();
    }
  }
  close() {
    closeOverlay2(props2().overlay);
  }
  submit(cx) {
    const d = props2().dialog;
    const value = this.input ? this.input.value() : "";
    if (this.input && !value.trim()) return this.close();
    const request2 = requestFor(d.action, value);
    this.close();
    const outside = pathsOf(request2).filter((p) => !inside(p, d.place.cwd));
    if (outside.length && !request2.outside) {
      return openDialog({
        kind: "confirm",
        place: d.place,
        title: "Outside this tab's folder",
        detail: `${outside.join(", ")} is outside ${d.place.cwd}. Do it anyway?`,
        action: { type: "request", request: { ...request2, outside: true } }
      });
    }
    cx.spawn(async () => {
      const result = await fsOp(d.place, request2);
      if (!result) return;
      if (result.outside) {
        return openDialog({
          kind: "confirm",
          place: d.place,
          title: "Outside this tab's folder",
          detail: `${result.error}. Do it anyway?`,
          action: { type: "request", request: { ...request2, outside: true } }
        });
      }
      const show = canonical(result.path ?? result.paths?.[0] ?? request2.dir);
      const n = (shared4("herdr-nvim.reveal")?.n ?? 0) + 1;
      setShared4("herdr-nvim.reveal", { tab: d.place.tab, path: show ?? "", n });
    });
  }
  render(cx) {
    const d = props2().dialog, t = theme2();
    const button = (id, label, primary, onClick) => h_flex2().id(id).h(32).px(14).items_center().rounded(8).border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised).text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5).cursor_pointer().hover((s) => s.opacity(0.88)).on_click(onClick).child(label);
    return v_flex2().id("herdr-nvim-dialog").track_focus(this.handle).on_key_down((e, cx2) => {
      if (e.key === "escape") this.close();
      else if (e.key === "enter" && !this.input) this.submit(cx2);
      else return;
      cx2.stop_propagation();
    }).w_full().p(18).gap(10).bg(t.popover).text_color(t.foreground).text_size(13).child(h_flex2().items_center().child(div2().flex_1().text_size(15).font_semibold().child(d.title)).child(div2().text_size(11).text_color(t.dim).child("Esc"))).when(Boolean(d.detail), (el) => el.child(div2().text_color(t.muted).child(d.detail))).when(Boolean(this.input), (el) => el.child(Input.new(this.input).h(36).px(10).rounded(9).border_1().border_color(t.accent).bg(t.background).text_size(12.8).text_color(t.foreground))).when(Boolean(d.hint), (el) => el.child(div2().text_size(11.5).text_color(t.dim).child(d.hint))).child(h_flex2().pt(8).gap(8).justify_end().child(button("dlg-cancel", "Cancel", false, () => this.close())).child(button("dlg-ok", d.kind === "input" ? "Save" : "Confirm", true, (_e, cx2) => this.submit(cx2))));
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/keys-help.js
import { div as div3 } from "gpui-kit";
import { v_flex as v_flex3, h_flex as h_flex3 } from "gpui-base";
import { closeOverlay as closeOverlay3, openOverlay as openOverlay3, props as props3, theme as theme3 } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/tree-keys.js
var KEYS = [
  {
    group: "Navigate",
    label: "j k  \u2193 \u2191",
    md: "`j`/`k`, \u2193/\u2191",
    what: "move",
    recipe: "move",
    on: { j: "down", down: "down", k: "up", up: "up" }
  },
  {
    group: "Navigate",
    label: "g G",
    md: "`g`/`G`",
    what: "first / last",
    recipe: "first / last row",
    on: { g: "first", G: "last" }
  },
  {
    group: "Navigate",
    label: "l  \u23CE  \u2192",
    md: "`l`, \u23CE, \u2192",
    what: "open in nvim, or open a folder",
    recipe: "open the file in the tab's nvim (it takes the keyboard), or open/close the folder",
    on: { l: "open", enter: "open", right: "open" }
  },
  {
    group: "Navigate",
    label: "h  \u2190",
    md: "`h`, \u2190",
    what: "close the folder",
    recipe: "close the folder (the open one, else the row's) and stand on it",
    on: { h: "close", left: "close" }
  },
  {
    group: "Navigate",
    label: "/",
    md: "`/`",
    what: "find a file",
    recipe: "find: type to fuzzy-search every file under the root (fff); \u23CE opens, Esc returns",
    on: { "/": "find" }
  },
  {
    group: "Navigate",
    label: "\u232B",
    md: "Backspace",
    what: "root: up a folder",
    recipe: "root up a folder",
    on: { backspace: "rootUp" }
  },
  {
    group: "Navigate",
    label: ".",
    md: "`.`",
    what: "root: this folder",
    recipe: "the row's folder becomes the root",
    on: { ".": "rootHere" }
  },
  {
    group: "Navigate",
    label: "~",
    md: "`~`",
    what: "root: back to the tab's folder",
    recipe: "root: back to the tab's folder",
    on: { "~": "rootHome" }
  },
  {
    group: "Navigate",
    label: "q  Esc",
    md: "`q`, Esc",
    what: "back to nvim",
    recipe: "back to the tab's nvim (Snacks closes its window; here the pair closes with cmd-e)",
    on: { q: "leave", escape: "leave" }
  },
  {
    group: "Files",
    label: "a",
    md: "`a`",
    what: "new file (end with / for a folder)",
    recipe: "new file in the row's folder (a dialog); end with `/` for a folder; a new file opens in nvim",
    on: { a: "add" }
  },
  {
    group: "Files",
    label: "r",
    md: "`r`",
    what: "rename",
    recipe: "rename (a path in the root; nvim's buffers, unsaved edits and language servers follow)",
    on: { r: "rename" }
  },
  {
    group: "Files",
    label: "Tab",
    md: "Tab",
    what: "select",
    recipe: "select the row (\u25CF) for `m`, `c`, `d`, `y`",
    on: { tab: "pick" }
  },
  {
    group: "Files",
    label: "m",
    md: "`m`",
    what: "move selected here (none: rename)",
    recipe: "move the selected rows into the row's folder (confirm); with none selected, rename",
    on: { m: "move" }
  },
  {
    group: "Files",
    label: "c",
    md: "`c`",
    what: "copy selected here (none: copy to a name)",
    recipe: "copy the selected rows into the row's folder (confirm); with none, copy to a new name",
    on: { c: "copy" }
  },
  {
    group: "Files",
    label: "d",
    md: "`d`",
    what: "delete",
    recipe: "delete (confirm); to the trash when the person's Snacks says so; their buffers close",
    on: { d: "delete" }
  },
  {
    group: "Files",
    label: "y p",
    md: "`y` / `p`",
    what: "yank paths / paste them here",
    recipe: "yank the paths into nvim's register / paste those files into the row's folder",
    on: { y: "yank", p: "paste" }
  },
  {
    group: "Files",
    label: "o",
    md: "`o`",
    what: "open with the system app",
    recipe: "open with the system's app",
    on: { o: "systemOpen" }
  },
  {
    group: "View",
    label: "H",
    md: "`H`",
    what: "hidden files",
    recipe: "show hidden files (starts as the person's Snacks explorer has it)",
    on: { H: "hidden" }
  },
  {
    group: "View",
    label: "I",
    md: "`I`",
    what: "git-ignored files",
    recipe: "show git-ignored files (starts as the person's Snacks explorer has it)",
    on: { I: "ignored" }
  },
  { group: "View", label: "Z", md: "`Z`", what: "close every folder", recipe: "close every folder", on: { Z: "collapse" } },
  { group: "View", label: "u", md: "`u`", what: "list again", recipe: "list again", on: { u: "reload" } },
  { group: "View", label: "?", md: "`?`", what: "this list", recipe: "every key, in a list", on: { "?": "help" } }
];
var TREE_KEY_ROW = {
  group: "Navigate",
  what: "hide the tree, back to nvim (in nvim: show it)",
  md: "the tree key (`space` `e`)",
  recipe: "hide the tree, back to nvim (nvim stays)"
};
var ACTIONS = new Map(KEYS.flatMap((entry) => Object.entries(entry.on)));
function helpGroups(treeKey) {
  const groups = [];
  for (const entry of KEYS) {
    let group = groups.find(([title]) => title === entry.group);
    if (!group) groups.push(group = [entry.group, []]);
    group[1].push([entry.label, entry.what]);
  }
  if (treeKey) groups.find(([title]) => title === TREE_KEY_ROW.group)[1].push([treeKey, TREE_KEY_ROW.what]);
  return groups;
}
function recipeTable() {
  const rows = [...KEYS, TREE_KEY_ROW].map((entry) => `| ${entry.md} | ${entry.recipe} |`);
  return ["| Key | Does |", "|---|---|", ...rows].join("\n");
}
if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("tree-keys.js")) console.log(recipeTable());

// herdr-app/vendor/herdr-nvim/herdr-nvim/keys-help.js
function keyLabel(presses) {
  return presses?.length ? presses.join(" ") : null;
}
function openKeyHelp(treeKey) {
  openOverlay3({ mod: "herdr-nvim", kind: "dialog", width: 780, props: { help: true, treeKey: keyLabel(treeKey) } });
}
var KeyHelp = class {
  constructor(cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
  }
  render() {
    const t = theme3(), shown3 = helpGroups(props3()?.treeKey);
    const close = () => closeOverlay3(props3().overlay);
    const group = ([title, keys]) => v_flex3().gap(4).child(div3().pt(6).text_size(11).font_semibold().text_color(t.dim).child(title.toUpperCase())).children(keys.map(([key2, what]) => h_flex3().gap(12).child(div3().w(84).flex_none().text_color(t.accent).font_family("JetBrains Mono").child(key2)).child(div3().flex_1().text_color(t.foreground).child(what))));
    return v_flex3().id("herdr-nvim-keys").track_focus(this.handle).on_key_down((e, cx) => {
      if (["escape", "q"].includes(e.key) || e.key_char === "?") {
        close();
        cx.stop_propagation();
      }
    }).w_full().p(18).gap(6).bg(t.popover).text_size(12.5).child(h_flex3().items_center().child(div3().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Files keys")).child(div3().text_size(11).text_color(t.dim).child("? / Esc"))).child(h_flex3().items_start().gap(28).child(v_flex3().flex_1().gap(6).children(shown3.slice(0, 1).map(group))).child(v_flex3().flex_1().gap(6).children(shown3.slice(1).map(group))));
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/pick.js
import { div as div4 } from "gpui-kit";
import { h_flex as h_flex4 } from "gpui-base";
import { hc, notify as notify3, openOverlay as openOverlay4, terminals as terminals2, theme as theme4 } from "herdr";
var starting = false;
var shown2 = null;
async function pick(at) {
  if (starting) return;
  if (shown2 && terminals2().some((t) => t.address === shown2 && t.state === "live")) {
    await hc(["kill", shown2]).catch(() => null);
  }
  shown2 = null;
  starting = true;
  let out = null;
  try {
    out = await nvim("pick-file", [], at);
  } finally {
    starting = false;
  }
  if (out === null) return;
  const result = JSON.parse(out);
  if (result.empty) {
    notify3({ title: "herdr-nvim: nothing to pick", body: result.empty, level: "warning", timeout: 8e3 });
    return;
  }
  openOverlay4({
    kind: "dialog",
    modal: true,
    width: 820,
    height: 470,
    layout: { type: "column", children: [
      { type: "block", size: { px: 38 }, content: { mod: "herdr-nvim", props: { bar: true } } },
      { type: "block", content: { terminal: result.terminal } }
    ] }
  });
  shown2 = result.terminal;
}
function keycap(t, k) {
  const symbol = k.length === 1 && !/[a-z0-9]/i.test(k);
  return div4().flex_none().min_w(18).h(18).px(5).flex().items_center().justify_center().rounded(4).border_1().border_color(t.border).bg(t.raised).when(!symbol, (e) => e.font_family("JetBrains Mono")).text_size(symbol ? 12 : 10.5).text_color(t.foreground).child(k);
}
function keyChip(t, caps, label) {
  return h_flex4().flex_none().gap(5).items_center().child(h_flex4().flex_none().gap(2).children(caps.map((k) => keycap(t, k)))).child(div4().flex_none().text_size(11.5).text_color(t.dim).child(label));
}
var PickBar = class {
  render() {
    const t = theme4();
    return h_flex4().size_full().px(14).gap(14).items_center().bg(t.chrome).border_b(1).border_color(t.border).text_size(12.5).child(div4().text_color(t.foreground).font_semibold().child("Open file from agent output")).child(div4().flex_1()).child(keyChip(t, ["\u2191", "\u2193"], "move")).child(keyChip(t, ["\u23CE"], "open in nvim")).child(keyChip(t, ["^U"], "clear")).child(keyChip(t, ["esc"], "close"));
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/preview.js
import { div as div5, image } from "gpui-kit";
import { v_flex as v_flex4, TextView } from "gpui-base";
import { appHome as appHome3, exec as exec4, panes as panes2, settings, setShared as setShared5, shared as shared5, theme as theme5 } from "herdr";
import * as fs from "fs/promises";

// herdr-app/vendor/herdr-nvim/herdr-nvim/mermaid.js
import { exec as exec3 } from "herdr";
var FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
var LINK_DEFINITION = /^ {0,3}\[(?!\^)[^\]]+\]:\s*\S/;
function splitMermaid(text) {
  const parts = [];
  const definitions = [];
  let md = [];
  let open = null;
  const closes = (line) => new RegExp(`^ {0,3}${open.fence[0] === "`" ? "`" : "~"}{${open.fence.length},}\\s*$`).test(line);
  for (const line of text.split("\n")) {
    if (open) {
      if (closes(line)) {
        if (open.mermaid) {
          if (md.length) parts.push({ md });
          md = [];
          parts.push({ mermaid: open.lines.join("\n") });
        } else md.push(open.start, ...open.lines, line);
        open = null;
      } else open.lines.push(line);
      continue;
    }
    const m = FENCE.exec(line);
    if (m && !(m[1][0] === "`" && m[2].includes("`"))) {
      open = { fence: m[1], mermaid: m[2].trim().split(/\s/)[0].toLowerCase() === "mermaid", lines: [], start: line };
    } else {
      md.push(line);
      if (LINK_DEFINITION.test(line)) definitions.push(line);
    }
  }
  const unclosed = open !== null;
  if (open) md.push(open.start, ...open.lines);
  if (md.length) parts.push({ md });
  if (!parts.some((p) => p.mermaid !== void 0)) return [{ md: text }];
  const takes = (i) => definitions.length && !(unclosed && i === parts.length - 1);
  return parts.map((p, i) => {
    if (p.md === void 0) return p;
    const own = p.md.join("\n");
    return { md: takes(i) ? `${own}

${definitions.join("\n")}` : own };
  });
}
function pngSize(bytes) {
  if (!bytes || bytes.length < 24 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) return null;
  const at = (i) => (bytes[i] << 24 | bytes[i + 1] << 16 | bytes[i + 2] << 8 | bytes[i + 3]) >>> 0;
  return { width: at(16), height: at(20) };
}
async function drawMermaid(code, mode, out) {
  const r = await exec3(bin(), ["app-mermaid", "--theme", mode, "--out", out, "--code", code]).catch((e) => ({ code: -1, stderr: String(e?.message ?? e) }));
  if (r.code === 0) return null;
  return (r.stderr ?? "").trim().replace(/^herdr-nvim: /, "") || "The diagram could not be drawn.";
}
function modeOf(background) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(background ?? "");
  if (!m) return "dark";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? "dark" : "light";
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/preview.js
var KINDS = {
  md: "markdown",
  markdown: "markdown",
  mdx: "markdown",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  bmp: "image",
  ico: "image",
  svg: "image"
};
var MAX_BYTES = { markdown: 2 * 1024 * 1024, image: 30 * 1024 * 1024 };
var CACHE = "mods/herdr-nvim/.cache";
var CACHE_KEEP = 40;
var PAD_X = 18;
var SHOWN = "herdr-nvim.previews";
var CACHED = "herdr-nvim.preview-cache";
function textSize() {
  const size = settings().font_size;
  return typeof size === "number" ? size : 14;
}
function previewKind(path) {
  const ext = /\.([^./]+)$/.exec(path ?? "")?.[1]?.toLowerCase();
  return ext && KINDS[ext] || null;
}
function withTab(byTab, tab, value) {
  const live = new Set(panes2().filter((p) => p.terminal === null && p.mod === "herdr-nvim").map((p) => p.tab));
  return { ...Object.fromEntries(Object.entries(byTab ?? {}).filter(([t]) => live.has(t))), [tab]: value };
}
function hashOf(data) {
  const unit = typeof data === "string" ? (i) => data.charCodeAt(i) : (i) => data[i];
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) h = Math.imul(h ^ unit(i), 16777619) >>> 0;
  return h.toString(16).padStart(8, "0") + data.length.toString(16);
}
var diagramNames = (code) => {
  const hash = hashOf(code);
  return { dark: `mermaid-dark-${hash}.png`, light: `mermaid-light-${hash}.png` };
};
function cacheRecord() {
  const { recent = [], shown: shown3 = {} } = shared5(CACHED) ?? {};
  return { recent, shown: shown3 };
}
function noteCached(name) {
  const { recent, shown: shown3 } = cacheRecord();
  setShared5(CACHED, { recent: [name, ...recent.filter((n) => n !== name)], shown: shown3 });
}
async function keepCached(tab, names) {
  const { recent, shown: shown3 } = cacheRecord();
  const nowShown = withTab(shown3, tab, names);
  const pinned = new Set(Object.values(nowShown).flat());
  const spare = recent.filter((n) => !pinned.has(n)).slice(0, CACHE_KEEP);
  setShared5(CACHED, { recent: [.../* @__PURE__ */ new Set([...names, ...recent])].filter((n) => pinned.has(n) || spare.includes(n)), shown: nowShown });
  const dir = `${appHome3()}/${CACHE}`;
  const files = await fs.readdir(dir).catch(() => []);
  const now = cacheRecord();
  const keep = /* @__PURE__ */ new Set([...now.recent, ...Object.values(now.shown).flat()]);
  for (const f of files) if (!f.startsWith(".") && !keep.has(f)) await fs.unlink(`${dir}/${f}`).catch(() => {
  });
}
async function cached(bytes, ext) {
  const name = `${hashOf(bytes)}.${ext}`;
  const dir = `${appHome3()}/${CACHE}`;
  noteCached(name);
  if (!await fs.exists(`${dir}/${name}`)) {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(`${dir}/${name}`, bytes);
  }
  return name;
}
async function diagram(code, mode, name) {
  const dir = `${appHome3()}/${CACHE}`;
  if (!await fs.exists(`${dir}/${name}`)) {
    noteCached(name);
    await fs.mkdir(dir, { recursive: true });
    const error = await drawMermaid(code, mode, `${dir}/${name}`);
    if (error) return { error };
  }
  const size = pngSize(await fs.readFile(`${dir}/${name}`).catch(() => null));
  return size ? { width: size.width / 2, height: size.height / 2 } : { error: "The diagram was not drawn." };
}
async function readFile2(file, text) {
  const read = (path) => text ? fs.readFile(path, "utf8") : fs.readFile(path);
  try {
    return await read(file);
  } catch {
    const r = await exec4(bin(), ["app-preview", "--stage", file]);
    if (r.code !== 0) throw new Error(r.stderr);
    const copy = r.stdout.trim();
    try {
      return await read(copy);
    } finally {
      await fs.unlink(copy).catch(() => {
      });
    }
  }
}
async function load(file) {
  const kind = previewKind(file);
  if (!kind) return { error: "Can't preview this kind of file." };
  let data;
  try {
    data = await readFile2(file, kind === "markdown");
  } catch {
    return { error: "The file is gone." };
  }
  if (data.length > MAX_BYTES[kind]) return { error: `Too big to preview (${(data.length / 1048576).toFixed(1)} MB).` };
  if (kind === "markdown") {
    const parts = splitMermaid(data);
    if (!parts.some((p) => p.mermaid !== void 0)) return { kind, text: data };
    return { kind, parts: parts.map((p) => p.mermaid === void 0 ? p : { ...p, names: diagramNames(p.mermaid) }) };
  }
  const ext = /\.([^./]+)$/.exec(file)[1].toLowerCase();
  return { kind, name: await cached(data, ext) };
}
var markdown = (id, text) => TextView.markdown(id, text).selectable(true);
var Preview = class {
  constructor(props5, cx) {
    this.file = canonical(props5.preview);
    this.tab = props5.tab;
    this.shown = null;
    this.mode = modeOf(theme5().background);
    this.drawn = /* @__PURE__ */ new Map();
    this.wake = null;
    setShared5(SHOWN, withTab(shared5(SHOWN), this.tab, this.file));
    cx.spawn(async (cx2) => {
      const ours = (changed) => !changed.length || changed.some((p) => same(p, this.file) || same(p, dirname(this.file)));
      while (!this.closed) {
        const s = await load(this.file);
        if (this.closed) break;
        this.shown = s;
        const names = this.pictures();
        for (const name of this.drawn.keys()) if (!names.includes(name)) this.drawn.delete(name);
        keepCached(this.tab, names);
        cx2.notify();
        this.nudge();
        while (!this.closed && !ours(await changesIn(dirname(this.file)))) ;
      }
    });
    cx.spawn((cx2) => this.drawDiagrams(cx2));
  }
  // The pane is gone (main.js `close`): the watch and draw loops end.
  close() {
    this.closed = true;
    this.nudge();
  }
  // Tells drawDiagrams there may be something new to draw.
  nudge() {
    const wake = this.wake;
    this.wake = null;
    wake?.();
  }
  // The diagrams of what the pane shows, in the theme it shows, one at a time
  // (a newer load or another theme is taken up after the one at hand), each
  // shown as it lands.
  async drawDiagrams(cx) {
    while (!this.closed) {
      const mode = this.mode;
      const part = this.shown?.parts?.find((p) => p.names && !this.drawn.has(p.names[mode]));
      if (!part) {
        await new Promise((resolve) => this.wake = resolve);
        continue;
      }
      const name = part.names[mode];
      const d = await diagram(part.mermaid, mode, name).catch((e) => ({ error: String(e?.message ?? e) }));
      if (this.closed) break;
      this.drawn.set(name, d);
      cx.notify();
    }
  }
  // The cache files of what the pane shows: an image, or each diagram's
  // pictures in both themes (so switching back finds them still there).
  pictures() {
    const s = this.shown;
    if (s?.kind === "image") return [s.name];
    return (s?.parts ?? []).flatMap((p) => p.names ? [p.names.dark, p.names.light] : []);
  }
  // Markdown with mermaid blocks: the text between them as markdown, each
  // diagram as its picture, at most the pane's width, all in one scroll.
  parts(s, t) {
    const room = this.width ? Math.max(40, this.width - 2 * PAD_X) : null;
    const diagramOf = (p, i) => {
      const name = p.names[this.mode];
      const d = this.drawn.get(name);
      if (!d) return div5().py(6).text_color(t.dim).child("Drawing diagram\u2026");
      if (d.error) {
        return v_flex4().gap(4).child(div5().text_color(t.ansi1).child(`Mermaid: ${d.error}`)).child(markdown(`herdr-nvim-preview-${i}`, "```mermaid\n" + p.mermaid + "\n```"));
      }
      const w = room ? Math.min(d.width, room) : d.width;
      return div5().py(6).child(image(`${CACHE}/${name}`).w(w).h(d.height * w / d.width));
    };
    return v_flex4().id("herdr-nvim-preview-parts").flex_1().min_h(0).w_full().px(PAD_X).py(12).overflow_y_scrollbar().on_size_change((size, cx) => {
      if (size.width !== this.width) {
        this.width = size.width;
        cx.notify();
      }
    }).children(s.parts.map((p, i) => p.names ? diagramOf(p, i) : markdown(`herdr-nvim-preview-${i}`, p.md)));
  }
  render() {
    const t = theme5();
    const mode = modeOf(t.background);
    if (mode !== this.mode) {
      this.mode = mode;
      this.nudge();
    }
    const s = this.shown;
    const body = !s ? div5() : s.error ? div5().m_auto().text_color(t.dim).child(s.error) : s.kind === "image" ? div5().flex_1().min_h(0).w_full().p(14).child(image(`${CACHE}/${s.name}`).size_full()) : s.parts ? this.parts(s, t) : markdown("herdr-nvim-preview", s.text).scrollable(true).flex_1().min_h(0).px(PAD_X).py(12);
    return v_flex4().id("herdr-nvim-preview").size_full().bg(t.background).text_size(textSize()).text_color(t.foreground).child(body);
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/sync.js
import { focused as focused3, layout, nextCommand, notify as notify4, panes as panes3, run as run3, setShared as setShared6, shared as shared6, spaces, terminals as terminals3 } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/sync-rule.js
function wanted(cur, prev, { native: native2, local, kept, hidByTreeKey }) {
  const followTab = (kept2) => {
    if (native2 && cur.nvim && !cur.files && !cur.other && !kept2) return "show";
    if (cur.files && (!cur.nvim || !native2 || kept2)) return "hide";
    return null;
  };
  if (prev && !prev.files && cur.files) return native2 ? { kept: false, nvim: local } : { panel: "hide" };
  if (!prev || prev.tab !== cur.tab) return { panel: followTab(kept) };
  if (prev.files !== cur.files) {
    if (hidByTreeKey) return { kept: true };
    return { nvim: !cur.other && cur.nvim && native2 };
  }
  if (prev.nvim !== cur.nvim) {
    if (!cur.nvim) return { kept: false, panel: followTab(false) };
    return { panel: followTab(kept) };
  }
  return {};
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/sync.js
var GRACE_MS = 1e3;
var WAIT_MS = 5e3;
var EXPECT_MS = 3e3;
var Sync = class {
  constructor(cx) {
    this.tabs = /* @__PURE__ */ new Map();
    this.before = new Set(terminals3().filter((t) => t.labels?.["herdr-nvim.sidebar"]).map((t) => t.address));
    cx.spawn(async (cx2) => {
      for (; ; ) {
        const mode = await treeMode().catch(() => null);
        if (mode && !this.leaving) filesButton(mode !== "nvim");
        await cx2.sleep(1e3);
      }
    });
    cx.spawn(async (cx2) => {
      for (; ; ) {
        const command = await nextCommand();
        const [verb, tab] = command.split(":");
        if (tab && verb !== "swap" && focused3()?.tab !== tab) continue;
        if (verb === "pick") pick(place());
        else if (verb === "swap") await this.startSwap(tab, decodeURIComponent(command.split(":").slice(2).join(":")), cx2);
        else if (verb === "reveal") await this.reveal(cx2);
        else if (verb === "toggle") await this.toggleTree(cx2);
        else if (verb === "files") this.filesNvimOnly(cx2);
        else if (verb === "uninstall") {
          this.leaving = true;
          filesButton(true);
        } else if (verb === "welcome") await welcome({ again: true });
      }
    });
  }
  // What the controller knows of a tab:
  // - expect: what our own open, close or swap will show, until the app's
  //   lists show it (`nvimOf`);
  // - kept: the tree key hid its tree, nvim kept (a switch back leaves it so);
  // - keepAt: when the tree key's hide was sent (the hide that follows is it);
  // - memory: the preview Files closed, which the next Files opens again.
  tabState(tab) {
    let t = this.tabs.get(tab);
    if (!t) this.tabs.set(tab, t = { expect: null, kept: false, keepAt: 0, memory: null });
    return t;
  }
  // What our own action will show in `tab` (`toggle`'s or `app-preview`'s
  // answer: opened/closed terminal, preview made/closed).
  expect(tab, made) {
    this.tabState(tab).expect = {
      opened: made.terminal ?? null,
      closed: made.closed ?? null,
      preview: Boolean(made.preview),
      closedPreview: made.closed_preview ?? null,
      since: Date.now()
    };
  }
  // Whether the tab's nvim pane is open (a preview in its place counts:
  // nvim keeps running behind it). Right after our own action the app's
  // lists may not show it yet: until they show its result (or EXPECT_MS),
  // that result is assumed, whatever tab is looked at meanwhile.
  nvimOf(tab) {
    const seen = nvimPanes(tab), t = this.tabState(tab), e = t.expect, preview = previewPane(tab);
    if (e && Date.now() - e.since > EXPECT_MS) t.expect = null;
    else if (e) {
      if (e.opened && !seen.includes(e.opened) && !ended(e.opened)) return true;
      if (e.preview && (!preview || preview === e.closedPreview)) return true;
      if (e.closed && seen.includes(e.closed)) return seen.length > 1 || Boolean(preview);
      if (e.closedPreview && preview === e.closedPreview) return seen.length > 0;
      t.expect = null;
    }
    return seen.length > 0 || Boolean(preview);
  }
  // Each render: what the tab looks like now, what that change asks for
  // (`wanted`), then make it so.
  look(cx) {
    this.focusTree();
    if (this.busy) return;
    const p = panelState(layout()), f = focused3();
    if (!p || !f?.tab) return;
    const to = this.panelWant;
    if (to && p.files !== to.files && Date.now() - to.since <= EXPECT_MS) return;
    this.panelWant = null;
    const cur = {
      tab: f.tab,
      at: place(f),
      files: p.files,
      other: p.other,
      nvim: this.nvimOf(f.tab),
      preview: Boolean(previewPane(f.tab))
    };
    const t = this.tabState(f.tab);
    if (t.memory && nvimPanes(f.tab).some((x) => x !== t.expect?.closed)) t.memory = null;
    const prev = this.prev;
    if (prev && prev.tab !== cur.tab) this.forgetGoneTabs();
    if (prev?.tab === cur.tab && prev.preview && !cur.nvim && cur.files) {
      if (!this.grace) {
        this.grace = Date.now();
        cx.spawn(async (cx2) => {
          await cx2.sleep(GRACE_MS + 50);
          cx2.notify();
        });
      }
      if (Date.now() - this.grace < GRACE_MS) return;
    }
    this.grace = null;
    this.prev = cur;
    const hidByTreeKey = prev?.tab === cur.tab && prev.files && !cur.files && Date.now() - t.keepAt < EXPECT_MS;
    if (prev?.files && !cur.files) t.keepAt = 0;
    const want = wanted(cur, prev, {
      native: shared6("herdr-nvim.tree") !== "nvim",
      local: !spaces().find((s) => s.id === f.space)?.machine,
      kept: t.kept,
      hidByTreeKey
    });
    if (want.kept !== void 0) t.kept = want.kept;
    if (want.panel === "show") {
      this.panelTo(true, () => showFiles(p));
      cur.files = true;
    }
    if (want.panel === "hide") {
      this.panelTo(false, () => hidePanel(p));
      cur.files = false;
    }
    if (want.nvim) this.act(cur, p, cx);
  }
  // Shows (true) or hides the panel, and remembers that until the layout
  // shows it (`look`).
  panelTo(files, change) {
    this.panelWant = { files, since: Date.now() };
    change();
  }
  // The tree key's hide: the tree goes, nvim stays and gets the keyboard.
  hideTreeKeepNvim(p, tab) {
    this.tabState(tab).keepAt = Date.now();
    this.panelTo(false, () => hidePanel(p));
    const terminal = nvimPanes(tab)[0];
    if (terminal) run3("pane.focus", { terminal });
  }
  // Tabs that are gone take their records with them.
  forgetGoneTabs() {
    const known = new Set(spaces().flatMap((s) => s.tabs.map((t) => t.id)));
    for (const tab of this.tabs.keys()) if (!known.has(tab)) this.tabs.delete(tab);
  }
  // `herdr-nvim.swap:<tab>:<file>` (the pane header's Preview, an image
  // opened any way): `file` rendered in the tab's nvim's place, or in the
  // preview's (`app-preview`). `herdr-nvim.swap:<tab>:` (Source): nvim back
  // in the preview's place (`toggle --state open`). Nothing else is decided
  // meanwhile, and the result is assumed until the lists show it, so the
  // moment with neither pane is not read as nvim closing.
  async startSwap(tab, file, cx) {
    for (const until = Date.now() + WAIT_MS; this.busy && Date.now() < until; ) await cx.sleep(100);
    if (this.busy) {
      notify4({ title: "herdr-nvim", body: "Still busy with the last action; try Preview / Source again.", level: "warning" });
      return;
    }
    const here = place();
    const at = here?.tab === tab ? here : { space: spaces().find((s) => s.tabs.some((t) => t.id === tab))?.id ?? null, tab, terminal: null, pane: null };
    if (!at.space || !file && !previewPane(tab)) return;
    this.busy = true;
    try {
      if (!file) await this.toggle(at, "open", cx);
      else {
        let made = await this.previewFast(at, file, cx);
        if (!made) {
          const out = await nvim("app-preview", ["--file", file], at);
          try {
            made = out && JSON.parse(out);
          } catch {
          }
        }
        if (made) this.expect(tab, made);
      }
    } finally {
      this.busy = false;
      cx.notify();
    }
  }
  // The panel opened or closed: open or close the tab's nvim to match.
  act(cur, p, cx) {
    this.busy = true;
    cx.spawn(async (cx2) => {
      try {
        const state = cur.files ? "open" : "close";
        if (state === "open" ? !cur.nvim : cur.nvim) await this.toggle(cur.at, state, cx2);
        cur.nvim = state === "open";
      } catch (e) {
        notify4({ title: "herdr-nvim", body: `Could not open or close the tab's nvim: ${e?.message ?? e}`, level: "error" });
      } finally {
        this.busy = false;
        cx2.notify();
      }
    });
  }
  // Opens or closes the nvim of the tab `at` (a `place()`), not whichever
  // tab is focused when the command runs. Closing is done here: the mod
  // knows the panes, so no process runs for it. A preview in nvim's place
  // closes too and is remembered for the tab (`memory`): the next open
  // shows it again (`toggle --preview`).
  async toggle(at, state, cx) {
    const t = this.tabState(at.tab);
    if (state === "close") {
      const terminal = nvimPanes(at.tab)[0] ?? null;
      const pane = terminal && panes3().find((p) => p.terminal === terminal)?.pane;
      const preview = previewPane(at.tab);
      if (pane || preview) {
        t.memory = preview ? (shared6("herdr-nvim.previews") ?? {})[at.tab] ?? null : null;
        if (preview) run3("pane.close", { pane: preview });
        if (pane) run3(this.fresh(terminal) ? "terminal.park" : "pane.close", this.fresh(terminal) ? { terminal } : { pane });
        this.expect(at.tab, { closed: terminal, closed_preview: preview });
        return { closed: terminal };
      }
    }
    const remembered = state === "open" ? t.memory : null;
    if (remembered) t.memory = null;
    const fast = state === "open" && await this.openFast(at, remembered, cx);
    if (fast) {
      this.expect(at.tab, fast);
      return fast;
    }
    const out = await nvim("toggle", ["--state", state, ...remembered ? ["--preview", remembered] : []], at);
    if (out === null) return null;
    let made = {};
    try {
      made = JSON.parse(out || "{}");
    } catch {
    }
    this.expect(at.tab, made);
    if (made.terminal) welcome();
    return made;
  }
  // An nvim screen this build made or showed (not one from before it).
  fresh(terminal) {
    return Boolean(terminal) && !this.before.has(terminal);
  }
  // Waits (at most `ms`) until `ready()` holds: the app applies commands a
  // moment after they are sent.
  async until(ready, ms, cx) {
    for (const end = Date.now() + ms; !ready(); ) {
      if (Date.now() > end) return false;
      await cx.sleep(10);
    }
    return true;
  }
  // `pane` focused (`terminal.keep` puts a terminal beside the focused pane).
  async focusPane(pane, cx) {
    if (focused3()?.pane !== pane) run3("pane.focus", { pane });
    return this.until(() => focused3()?.pane === pane, 500, cx);
  }
  // Files again, with no process to wait for: in a tab with one pane of its
  // own, the parked nvim back beside it (`terminal.keep`, focused), or the
  // preview Files closed, nvim aimed at where the person is as `toggle` does
  // (`herdr-nvim aim`, not waited for); in a preview's place (Source), the
  // parked nvim. Null: herdr-nvim makes the pane (`toggle`): the first time in a
  // tab, in a tab with several panes (`keep` can only go beside one), or
  // after an install or restart (`fresh`).
  async openFast(at, remembered, cx) {
    const own = ownPanes(at.tab), preview = previewPane(at.tab), parked = parkedNvim(at.tab);
    const { across, beside } = await appConfig();
    if (preview) {
      if (!this.fresh(parked) || !await this.focusPane(preview, cx)) return null;
      run3("terminal.keep", { terminal: parked, place: across });
      await this.until(() => nvimPanes(at.tab).includes(parked), 1e3, cx);
      run3("pane.close", { pane: preview });
      return { terminal: parked, closed_preview: preview };
    }
    if (own.length !== 1) return null;
    if (remembered) {
      nvim("aim", [], at, { quiet: true });
      run3("pane.split", { pane: own[0].pane, direction: beside, mod: "herdr-nvim", props: { preview: remembered, tab: at.tab } });
      return { preview: true };
    }
    if (!this.fresh(parked) || !await this.focusPane(own[0].pane, cx)) return null;
    nvim("aim", [], at, { quiet: true });
    run3("terminal.keep", { terminal: parked, place: beside });
    return { terminal: parked };
  }
  // Preview with no process to start: `file` rendered in nvim's place (nvim
  // parked behind it) or in a preview's (that one closed), split across its
  // pane so the new one takes its exact slot; with neither shown, beside a
  // tab with one pane. Null: `app-preview` does it.
  async previewFast(at, file, cx) {
    const { across, beside } = await appConfig();
    const props5 = { preview: file, tab: at.tab };
    const nvimTerminal = nvimPanes(at.tab)[0] ?? null;
    const nvimPane = nvimTerminal && panes3().find((p) => p.terminal === nvimTerminal)?.pane;
    const old = previewPane(at.tab), own = ownPanes(at.tab);
    const shown3 = () => panes3().some((p) => p.tab === at.tab && p.mod === "herdr-nvim" && p.pane !== old);
    if (nvimPane) {
      if (!this.fresh(nvimTerminal)) return null;
      run3("pane.split", { pane: nvimPane, direction: across, mod: "herdr-nvim", props: props5 });
      await this.until(shown3, 1e3, cx);
      run3("terminal.park", { terminal: nvimTerminal });
      return { preview: true, closed: nvimTerminal };
    }
    if (old) {
      run3("pane.split", { pane: old, direction: across, mod: "herdr-nvim", props: props5 });
      await this.until(shown3, 1e3, cx);
      run3("pane.close", { pane: old });
      return { preview: true, closed_preview: old };
    }
    if (own.length !== 1) return null;
    run3("pane.split", { pane: own[0].pane, direction: beside, mod: "herdr-nvim", props: props5 });
    return { preview: true };
  }
  // The tree key in nvim: hide the tree when it shows (nvim stays and keeps
  // the keyboard), else reveal.
  // `herdr-nvim.files` (cmd-e with `tree = "nvim"`): the tab's nvim opened or
  // closed; no panel.
  filesNvimOnly(cx) {
    const f = focused3();
    if (!f?.tab || this.busy) return;
    const nvimOpen = this.nvimOf(f.tab);
    this.act({ tab: f.tab, at: place(f), files: !nvimOpen, nvim: nvimOpen }, null, cx);
  }
  async toggleTree(cx) {
    if (await treeMode() === "nvim") return;
    const f = focused3(), p = panelState(layout());
    if (!f?.tab || !p || this.busy) return;
    if (!p.files) return this.reveal(cx);
    this.hideTreeKeepNvim(p, f.tab);
    cx.notify();
  }
  // cmd-shift-e / `<leader>E`: the tree, on the file nvim shows.
  async reveal(cx) {
    const f = focused3(), p = panelState(layout());
    if (!f?.tab || !p || this.busy) return;
    const at = place(f);
    this.tabState(f.tab).kept = false;
    this.busy = true;
    try {
      const mode = await treeMode();
      let terminal = nvimPanes(f.tab)[0];
      if (!terminal && previewPane(f.tab)) {
        if (!p.files) this.panelTo(true, () => showFiles(p));
        this.prev = { tab: f.tab, files: true, other: false, nvim: true };
        return;
      }
      if (!terminal) terminal = (await this.toggle(at, "open", cx))?.terminal;
      if (!terminal) return;
      if (mode === "nvim") return run3("pane.focus", { terminal });
      setShared6("herdr-nvim.reveal", { tab: f.tab, path: "", n: (shared6("herdr-nvim.reveal")?.n ?? 0) + 1 });
      if (!p.files) this.panelTo(true, () => showFiles(p));
      this.prev = { tab: f.tab, files: true, other: false, nvim: true };
      this.pendingFocus = { terminal, since: shared6("herdr-nvim.tree-laid-out") ?? 0, shown: p.files };
    } finally {
      this.busy = false;
      cx.notify();
    }
  }
  // The tree is reached with `pane.go` from the tab's nvim pane, so it must
  // have been laid out first: right away if the panel was already shown, else
  // once the tree reports its first size.
  focusTree() {
    const want = this.pendingFocus;
    if (!want) return;
    if (!want.shown && (shared6("herdr-nvim.tree-laid-out") ?? 0) === want.since) return;
    this.pendingFocus = null;
    goToTree(want.terminal);
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/tree-view.js
import { div as div6, svg } from "gpui-kit";
import { v_flex as v_flex5, h_flex as h_flex5, Scrollbar, VirtualListScrollHandle, v_virtual_list } from "gpui-base";
import { focused as focused5, home as home2, layout as layout2, nextCommand as nextCommand2, notify as notify5, readTextFile as readTextFile3, run as run4, setShared as setShared7, shared as shared7, spaces as spaces2, theme as theme6 } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim/tree.js
import { exec as exec5 } from "herdr";
async function listFolder(path) {
  const r = await exec5(bin(), ["app-list", path]);
  if (r.code !== 0) throw new Error(r.stderr.trim().replace(/^herdr-nvim: /, "") || `Cannot list ${path}`);
  return JSON.parse(r.stdout).entries;
}
var tops = /* @__PURE__ */ new Map();
async function topOf(cwd) {
  if (!tops.has(cwd)) {
    const top = await exec5("git", ["rev-parse", "--show-toplevel"], { cwd }).catch(() => null);
    if (top?.code !== 0) return null;
    tops.set(cwd, canonical(top.stdout.trim()));
  }
  return tops.get(cwd);
}
async function gitMarks(cwd) {
  const top = await topOf(cwd);
  if (!top) return {};
  const status = await exec5("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=normal"], { cwd }).catch(() => null);
  const marks = {};
  if (status?.code !== 0) return marks;
  for (const entry of status.stdout.split("\0").filter(Boolean)) {
    const xy = entry.slice(0, 2);
    marks[key(child(top, entry.slice(3).replace(/\/$/, "")))] = xy === "??" || xy.includes("A") ? "A" : xy.includes("U") ? "U" : xy.includes("D") ? "D" : "M";
  }
  return marks;
}
function markOf(marks, abs) {
  const own = marks[key(abs)];
  if (own) return own;
  for (let dir = abs, up = dirname(abs); up !== dir; dir = up, up = dirname(up)) {
    if (marks[key(up)] === "A") return "A";
  }
  return null;
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/tree-model.js
var ROWS = 3e3;
var GIT_EVERY_MS = 2e3;
var AT_ONCE = 6;
async function each(items, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}
var TreeModel = class {
  constructor() {
    this.opened = /* @__PURE__ */ new Map();
    this.reset(null);
    this.showHidden = false;
    this.showIgnored = false;
  }
  // A new root, with the folders that were open when it was last shown.
  reset(root) {
    if (this.root) this.opened.set(this.root, this.open);
    this.version = (this.version ?? 0) + 1;
    this.resets = (this.resets ?? 0) + 1;
    this.root = root;
    this.marksAt = 0;
    this.entries = /* @__PURE__ */ new Map();
    this.loads = /* @__PURE__ */ new Map();
    this.open = new Set(root ? this.opened.get(root) : []);
    this.marks = {};
  }
  // Lists `folder` (and which of its entries git ignores).
  // The latest listing of a folder wins, whichever finishes first; one that
  // changed nothing changes no rows. Returns whether it changed any.
  async load(folder) {
    const resets = this.resets, seq = (this.loads.get(folder) ?? 0) + 1;
    this.loads.set(folder, seq);
    const entries = await listFolder(folder);
    if (this.resets !== resets || this.loads.get(folder) !== seq) return false;
    const same2 = (e, f) => e.name === f.name && e.dir === f.dir && e.hidden === f.hidden && e.ignored === f.ignored;
    const was = this.entries.get(folder);
    if (was && was.length === entries.length && was.every((e, i) => same2(e, entries[i]))) return false;
    this.entries.set(folder, entries);
    this.version++;
    return true;
  }
  async reload() {
    await each([this.root, ...this.open], (folder) => this.load(folder).catch(() => {
    }));
    await this.refreshMarks();
  }
  async refreshMarks() {
    const root = this.root, resets = this.resets;
    this.marksAt = Date.now();
    const marks = await gitMarks(root);
    if (this.resets === resets) this.marks = marks;
  }
  // After a watch batch (absolute paths; one that holds the root means
  // everything): lists again only the folders on screen a changed path is in
  // (or is), so events inside closed folders list nothing. Git marks follow
  // unless they ran less than GIT_EVERY_MS ago: then the result says "later"
  // and the caller runs refreshMarks once that time is up.
  async reloadChanged(changed) {
    const root = this.root;
    if (!changed?.length || changed.some((path) => same(path, root))) {
      await this.reload();
      return { marks: "done" };
    }
    const unseen = (path) => {
      if (path.includes("/.git/") || path.endsWith("/.git")) return true;
      const rel = relative(path, root);
      if (this.showIgnored || !rel) return false;
      let folder = root;
      for (const part of rel.split("/")) {
        if (this.entries.get(folder)?.some((e) => e.ignored && e.name === part)) return true;
        folder = child(folder, part);
      }
      return false;
    };
    const seen = changed.filter((path) => !unseen(path));
    if (!seen.length) return { marks: "none" };
    const listed = new Map([root, ...this.open].map((folder) => [key(folder), folder]));
    const touched = /* @__PURE__ */ new Set();
    for (const path of seen) {
      for (const folder of [dirname(path), path]) if (listed.has(key(folder))) touched.add(listed.get(key(folder)));
    }
    await each(touched, (folder) => this.load(folder).catch(() => {
    }));
    if (Date.now() - this.marksAt < GIT_EVERY_MS) return { marks: "later" };
    await this.refreshMarks();
    return { marks: "done" };
  }
  shown(folder, entry) {
    if (!this.showHidden && entry.hidden) return false;
    if (!this.showIgnored && entry.ignored) return false;
    return true;
  }
  // The rows on screen, depth first through the open folders; built again
  // only after something they show changed (a render builds none).
  rows() {
    const key2 = `${this.version}:${this.showHidden}:${this.showIgnored}`;
    if (this.rowsKey !== key2) {
      this.rowsKey = key2;
      this.rowsCache = this.walk();
    }
    return this.rowsCache;
  }
  walk(folder = this.root, depth = 0, out = []) {
    for (const entry of this.entries.get(folder) ?? []) {
      if (out.length >= ROWS) break;
      if (!this.shown(folder, entry)) continue;
      const abs = child(folder, entry.name);
      out.push({ ...entry, abs, depth });
      if (entry.dir && this.open.has(abs)) this.walk(abs, depth + 1, out);
    }
    return out;
  }
  async toggle(abs) {
    if (this.open.has(abs)) return this.close(abs);
    this.open.add(abs);
    this.version++;
    if (!this.entries.has(abs)) await this.load(abs);
  }
  close(abs) {
    for (const folder of [...this.open]) if (inside(folder, abs)) this.open.delete(folder);
    this.version++;
  }
  collapseAll() {
    this.open.clear();
    this.version++;
  }
  // Opens every folder on the way to `abs` (inside the root), and shows
  // hidden or ignored entries if one on the way is: its row's path, named as
  // the listings name it (on Windows a path may differ from them in case),
  // or null if it can't be shown.
  // A reset while it waits for a listing ends it, before it opens or shows
  // anything in the new root's tree; so does `stop()` (its caller gave up).
  async expandTo(abs, stop = () => false) {
    const rel = this.root && relative(abs, this.root);
    if (!rel) return null;
    const resets = this.resets;
    let folder = this.root, entry = null;
    for (const part of rel.split("/")) {
      if (entry) {
        folder = child(folder, entry.name);
        if (!this.open.has(folder)) {
          this.open.add(folder);
          this.version++;
        }
      }
      if (!this.entries.has(folder)) await this.load(folder).catch(() => {
      });
      if (this.resets !== resets || stop()) return null;
      entry = this.entries.get(folder)?.find((e) => same(e.name, part)) ?? { name: part, hidden: part.startsWith(".") };
      if (entry.hidden) this.showHidden = true;
      if (entry.ignored) this.showIgnored = true;
    }
    return child(folder, entry.name);
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/tree-parts.js
import { focused as focused4 } from "herdr";
var ARRIVAL_STEP_MS = 100;
var ARRIVAL_STEPS = 20;
function focusKey() {
  const f = focused4();
  return f ? `${f.space}|${f.tab}|${f.pane}|${f.terminal}` : "";
}
var TabRoots = class {
  constructor() {
    this.roots = /* @__PURE__ */ new Map();
  }
  remember(tab, tabRoot, root) {
    this.roots.set(tab, { tabRoot, root });
  }
  // The root to show for `tab` whose folder is `tabRoot`.
  rootFor(tab, tabRoot) {
    const saved = this.roots.get(tab);
    return saved && same(saved.tabRoot, tabRoot) ? saved.root : tabRoot;
  }
};
var KeyboardHandover = class {
  // `handle`: the tree's focus handle; `nvimStamp()`: the tab's nvim's last
  // FocusGained stamp (it changes when nvim takes the keyboard).
  constructor(handle, nvimStamp) {
    this.handle = handle;
    this.nvimStamp = nvimStamp;
    this.arrival = null;
  }
  // The person left (q / Esc / the tree key): stop making sure.
  cancel() {
    this.arrival = null;
  }
  // The app gave this tree the keyboard (`pane.go`, cmd-shift-e, the tree
  // key): take it, and make sure it took. The app draws the tree as focused
  // from that moment, but the keys reach the tree only while its own handle
  // has GPUI's focus, and a handover can be lost (reported from the person's app:
  // highlighted, no keys until a click). So, for this arrival only, the tree
  // takes the keyboard again while it doesn't hold it, and stops as soon as it
  // has held it twice in a row, or the person has gone elsewhere: another
  // pane, tab or space (`focused()` changed), the tab's nvim got the keyboard
  // (its FocusGained stamp changed), they left with q / Esc / the tree key, or
  // another "focus" arrived. Never on render, never after it settled.
  //
  // The cause is the app's: it draws a pane's focus ring before the view
  // that should hold the keyboard does. Fixed upstream after 0.1.12
  // (herdrdev/herdr-app 558cf56, "hide pane focus ring when another view
  // holds keyboard"; herdrdev/herdr-app#362). Remove this retry once a
  // release has that fix.
  arrive(cx) {
    const arrival = this.arrival = { where: focusKey() };
    try {
      this.handle.focus();
    } catch {
    }
    cx.spawn(async (cx2) => {
      arrival.nvim = await this.nvimStamp();
      let held = 0;
      for (let step = 0; step < ARRIVAL_STEPS && this.arrival === arrival; step++) {
        await cx2.sleep(ARRIVAL_STEP_MS);
        if (this.arrival !== arrival || focusKey() !== arrival.where) break;
        if (await this.nvimStamp() !== arrival.nvim) break;
        if (this.handle.is_focused()) {
          if (++held >= 2) break;
          continue;
        }
        held = 0;
        try {
          this.handle.focus();
        } catch {
        }
        cx2.notify();
      }
      if (this.arrival === arrival) this.arrival = null;
    });
  }
};
function jumpRoot(file, tabRoot, top) {
  return inside(file, tabRoot) ? tabRoot : top ?? dirname(file);
}

// herdr-app/vendor/herdr-nvim/herdr-nvim/tree-view.js
var TREE_KEY = ["space", "e"];
var HINT = "? keys";
var FIND_PAUSE_MS = 120;
function place2() {
  const f = focused5();
  const space = spaces2().find((s) => s.id === f?.space) ?? spaces2().find((s) => s.active);
  return { space: space?.id ?? null, tab: f?.tab ?? null, machine: space?.machine ?? null };
}
var Tree = class {
  constructor(cx) {
    this.handle = cx.focus_handle();
    this.scroll = VirtualListScrollHandle.new();
    this.scrolledTo = null;
    this.model = new TreeModel();
    this.place = null;
    this.selected = 0;
    this.picked = /* @__PURE__ */ new Set();
    this.filter = null;
    this.roots = new TabRoots();
    this.nvimFile = void 0;
    this.away = null;
    this.handover = new KeyboardHandover(this.handle, () => this.nvimFocusStamp());
    this.revealed = shared7("herdr-nvim.reveal")?.n ?? 0;
    cx.spawn(async (cx2) => {
      for (; ; ) {
        const command = await nextCommand2();
        if (command === "focus") {
          const keep = this.overlayOpen || this.pressing || this.nvimFile !== void 0;
          this.overlayOpen = this.pressing = false;
          if (this.selected < 0) this.selected = 0;
          this.handover.arrive(cx2);
          cx2.notify();
          this.readTreeKey();
          if (!keep) cx2.spawn(async (cx3) => this.revealCurrent(cx3));
        } else if (command === "click") {
          this.handle.focus();
          this.pressed(cx2);
        }
      }
    });
  }
  // Follow the focused tab. The root is the tab's folder (its nvim's, as a
  // real path: RECIPE.md "The tab's folder"), or one the person chose with
  // `.` / ⌫ / a crumb / a jump for this tab.
  follow(cx) {
    const next = place2();
    const moved = next.tab !== this.place?.tab || next.machine !== this.place?.machine;
    this.place = next;
    if (!moved) return;
    this.watching = null;
    this.nvimFile = void 0;
    this.away = null;
    this.currentGen = (this.currentGen ?? 0) + 1;
    const life = this.life = (this.life ?? 0) + 1;
    if (next.machine || !next.tab) {
      this.rootTab = next.tab;
      this.tabRoot = null;
      return this.setRoot(null, cx);
    }
    this.rootTab = next.tab;
    cx.spawn(async (cx2) => {
      const now = await current(next);
      if (this.place?.tab !== next.tab || this.life !== life) return;
      if (now.tab_root) this.adopt(next.tab, now.tab_root, cx2);
      this.watchCurrent(next, cx2, now);
    });
  }
  // The tab's folder is `tabRoot`: show the root chosen for this tab, unless
  // the tab's folder changed since (then the folder itself).
  adopt(tab, tabRoot, cx) {
    if (this.rootTab !== tab || this.shownTab === tab && same(this.tabRoot, tabRoot)) return;
    this.shownTab = tab;
    this.tabRoot = tabRoot;
    this.setRoot(this.roots.rootFor(tab, tabRoot), cx);
    cx.notify();
  }
  // The view is gone (main.js `close`): its watch loops end.
  close() {
    this.rootGen = (this.rootGen ?? 0) + 1;
    this.currentGen = (this.currentGen ?? 0) + 1;
    this.life = (this.life ?? 0) + 1;
  }
  // The tab, with its folder as the tree knows it: what operations get.
  where() {
    return { space: this.place?.space, tab: this.place?.tab, cwd: this.tabRoot ?? this.model.root };
  }
  // Shows `root` and watches it. Each root gets one watch loop, ended by the
  // next setRoot (`rootGen`); the same root again (two tabs on one repo, or
  // back to a tab) keeps the loop, the listing and the selection.
  setRoot(root, cx) {
    if (this.rootTab && root) this.roots.remember(this.rootTab, this.tabRoot, root);
    if (root && root === this.model.root && !this.error) return;
    const gen = this.rootGen = (this.rootGen ?? 0) + 1;
    const keep = { hidden: this.model.showHidden, ignored: this.model.showIgnored };
    this.model.reset(root);
    Object.assign(this.model, { showHidden: keep.hidden, showIgnored: keep.ignored });
    this.selected = 0;
    this.picked.clear();
    this.filter = null;
    this.error = null;
    this.away = null;
    if (!root) return;
    cx.spawn(async (cx2) => this.showNvimFile(cx2));
    cx.spawn(async (cx2) => {
      try {
        await this.model.reload();
        cx2.notify();
        while (this.rootGen === gen) {
          const changed = await changesIn(root);
          if (this.rootGen !== gen) return;
          if (!panelState(layout2())?.files) {
            this.stale = true;
            continue;
          }
          const { marks } = await this.model.reloadChanged(changed);
          if (marks === "none") continue;
          cx2.notify();
          if (marks === "later" && !this.marksDue) {
            this.marksDue = true;
            cx2.spawn(async (cx3) => {
              await cx3.sleep(GIT_EVERY_MS);
              this.marksDue = false;
              if (this.rootGen !== gen) return;
              await this.model.refreshMarks();
              cx3.notify();
            });
          }
        }
      } catch (e) {
        if (this.rootGen === gen) {
          this.error = String(e);
          cx2.notify();
        }
      }
    });
    if (!this.defaults) {
      this.defaults = true;
      cx.spawn(async (cx2) => {
        const d = await fsOp(this.where(), request.defaults(), { quiet: true });
        if (d) Object.assign(this.model, { showHidden: d.hidden, showIgnored: d.ignored });
        cx2.notify();
      });
    }
  }
  // The file the tab's nvim shows: selected (and its folders opened) whenever
  // it changes, without taking the keyboard. One loop at a time: the next
  // call ends this one (`currentGen`).
  watchCurrent(where, cx, known = null) {
    const gen = this.currentGen = (this.currentGen ?? 0) + 1;
    cx.spawn(async (cx2) => {
      const { file, watch } = known ?? await current(where);
      if (this.currentGen !== gen) return;
      this.watching = watch;
      this.watchingTab = where.tab;
      this.readTreeKey();
      await this.seeFile(file, cx2);
      if (!watch) return;
      let seen = await this.nvimState();
      if (this.currentGen === gen && seen.folder) this.adopt(where.tab, seen.folder, cx2);
      while (this.currentGen === gen) {
        const changed = await changesIn(dirname(watch));
        if (this.currentGen !== gen) return;
        if (changed.length && !changed.some((p) => key(p).startsWith(key(watch)) || same(p, dirname(watch)))) continue;
        const now = await this.nvimState();
        if (now.folder && now.folder !== seen.folder) this.adopt(where.tab, now.folder, cx2);
        await this.seeFile(now.file, cx2);
        if (now.focus !== seen.focus) cx2.notify();
        seen = now;
      }
    });
  }
  // What the tab's nvim tells the tree, one JSON file (lua/herdr-nvim/app.lua
  // `write_state`): {file, folder, cwd, tree_key, leader, focus}; {} before
  // it wrote.
  async nvimState() {
    const ours = this.watching && this.watchingTab === this.place?.tab;
    const text = ours ? await readTextFile3(this.watching).catch(() => null) : null;
    let state = {};
    try {
      state = text && JSON.parse(text) || {};
    } catch {
    }
    return { ...state, file: canonical(state.file), folder: canonical(state.folder) };
  }
  // What the tab's nvim wrote on its last FocusGained.
  async nvimFocusStamp() {
    return (await this.nvimState()).focus ?? null;
  }
  // nvim shows `file` (null: a buffer with no file, `:help`, a terminal,
  // which changes nothing).
  async seeFile(file, cx) {
    if (!file || file === this.nvimFile) return;
    this.nvimFile = file;
    await this.showNvimFile(cx);
  }
  // nvim's file against the root, whenever either changes: inside, it is
  // selected; outside, the tree stays, drops its selection (it would point at
  // a file nvim doesn't show), and the row under the header offers the jump
  // once git says where it goes (not awaited: nothing waits for git).
  async showNvimFile(cx) {
    const file = this.nvimFile, root = this.model.root, tabRoot = this.tabRoot, life = this.life;
    if (!file || !root) return;
    if (inside(file, root)) {
      if (this.away) {
        this.away = null;
        cx.notify();
      }
      return this.reveal(file, cx);
    }
    this.revealSeq = (this.revealSeq ?? 0) + 1;
    this.current = this.revealing = null;
    this.selected = -1;
    cx.notify();
    cx.spawn(async (cx2) => {
      const target = await this.jumpTarget(file);
      if (this.nvimFile !== file || this.model.root !== root || this.tabRoot !== tabRoot || this.life !== life || !target) return;
      this.away = { file, root: target };
      cx2.notify();
    });
  }
  // Where a jump to `file` takes the tree (jumpRoot); null without a tab folder.
  async jumpTarget(file) {
    const tabRoot = this.tabRoot;
    if (!tabRoot) return null;
    return jumpRoot(file, tabRoot, inside(file, tabRoot) ? null : await topOf(dirname(file)));
  }
  // The tree moves to nvim's `file` (the row under the header, cmd-shift-e):
  // a root the person chose, kept for the tab like `.` or ⌫ (TabRoots).
  async jump(file, cx) {
    const ours = this.revealGuard();
    const root = await this.jumpTarget(file);
    if (ours() && root && this.nvimFile === file) this.setRoot(root, cx);
  }
  // A check that what starts now is still the tree's to finish: no newer
  // reveal or key move, the same tab, the view open (the counters, constructor).
  revealGuard() {
    const seq = this.revealSeq = (this.revealSeq ?? 0) + 1, tab = this.rootTab, life = this.life;
    return () => seq === this.revealSeq && this.rootTab === tab && this.life === life;
  }
  // nvim's file (the last one, while nvim shows a buffer with no file),
  // asked for: arriving with the keyboard, or with `jump` (cmd-shift-e,
  // <leader>E, the tree key) the tree also moves to a file outside its root.
  // With nothing of nvim's to show, the first row.
  async revealCurrent(cx, jump = false) {
    if (!this.place?.tab || this.place.machine) return;
    const ours = this.revealGuard();
    const state = this.watching && this.watchingTab === this.place.tab ? await this.nvimState() : null;
    const now = state?.folder ? { file: state.file, tab_root: state.folder } : await current(this.place);
    if (!ours()) return;
    if (now.tab_root && !same(now.tab_root, this.tabRoot)) this.adopt(this.rootTab, now.tab_root, cx);
    const file = now.file || this.nvimFile, shown3 = file && inside(file, this.model.root ?? "");
    if (file) this.nvimFile = file;
    if (file && jump && !shown3) return this.jump(file, cx);
    if (file) await this.showNvimFile(cx);
    if (!shown3) {
      this.selected = 0;
      this.revealing = null;
      cx.notify();
    }
  }
  // Selects `path`, opening its folders (after listing everything again,
  // with `reload`); if it isn't listed yet (just created), render selects it
  // once it is. The latest reveal wins, whichever finishes first.
  async reveal(path, cx, reload = false) {
    if (!path || !inside(path, this.model.root ?? "")) return;
    const ours = this.revealGuard();
    if (reload) await this.model.reload().catch(() => {
    });
    const row = await this.model.expandTo(path, () => !ours());
    if (!ours() || !row) return;
    this.current = row;
    this.revealing = row;
    cx.notify();
  }
  rows() {
    if (this.filter) return this.filter.results.map((rel) => ({ name: rel, abs: join(this.filter.root, rel), dir: false, depth: 0 }));
    return this.model.rows();
  }
  // The folder an action works in: the row's own folder, or its parent.
  dirOf(row) {
    return row ? row.dir ? row.abs : dirname(row.abs) : this.model.root;
  }
  targets(row) {
    return this.picked.size ? [...this.picked] : row ? [row.abs] : [];
  }
  dialog(spec) {
    this.overlayOpen = true;
    openDialog({ place: this.where(), ...spec });
  }
  async openRow(row, cx) {
    if (!row) return;
    if (row.dir) {
      await this.model.toggle(row.abs).catch((e) => notify5({ title: "Cannot open folder", body: String(e), level: "error" }));
      return cx.notify();
    }
    this.busy = true;
    cx.notify();
    const where = tabOf(this.where());
    if (previewKind(row.abs) === "image") run4(`herdr-nvim.swap:${where.tab}:${encodeURIComponent(row.abs)}`);
    else {
      const out = await nvim("open", ["--no-focus", row.abs], where);
      let terminal = null;
      try {
        terminal = out && JSON.parse(out).terminal;
      } catch {
      }
      if (terminal) run4("pane.focus", { terminal });
    }
    this.busy = false;
    cx.notify();
  }
  // Snacks' `h`: close the open folder, else the one the row is in, and stand on it.
  closeRow(row, cx) {
    if (!row) return;
    const folder = row.dir && this.model.open.has(row.abs) ? row.abs : dirname(row.abs);
    if (folder === this.model.root) return;
    this.model.close(folder);
    const at = this.model.rows().findIndex((r) => r.abs === folder);
    if (at >= 0) this.selected = at;
    cx.notify();
  }
  action(name, row, cx) {
    const rel = (path) => relative(path, this.model.root) ?? path;
    switch (name) {
      case "add":
        return this.dialog({
          kind: "input",
          title: "New file or folder",
          hint: `In ${rel(this.dirOf(row)) || "."}/ \u2014 end with / for a folder`,
          action: { type: "create", dir: this.dirOf(row) }
        });
      case "rename":
        if (row) this.dialog({
          kind: "input",
          title: "Rename",
          value: rel(row.abs),
          hint: "A path in this folder; the tab's nvim updates its buffers and language servers",
          action: { type: "rename", from: row.abs, base: this.model.root }
        });
        return;
      case "move": {
        if (!this.picked.size) return this.action("rename", row, cx);
        const dir = this.dirOf(row), paths = [...this.picked];
        this.picked.clear();
        return this.dialog({
          kind: "confirm",
          title: `Move ${paths.length} item${paths.length > 1 ? "s" : ""} to ${rel(dir) || "."}/?`,
          detail: paths.map(rel).join(", "),
          action: { type: "request", request: request.move(paths, dir) }
        });
      }
      case "copy":
        if (this.picked.size) {
          const paths = [...this.picked];
          this.picked.clear();
          return this.dialog({
            kind: "confirm",
            title: `Copy ${paths.length} item${paths.length > 1 ? "s" : ""} to ${rel(this.dirOf(row)) || "."}/?`,
            detail: paths.map(rel).join(", "),
            action: { type: "request", request: request.copyInto(paths, this.dirOf(row)) }
          });
        }
        if (row) this.dialog({
          kind: "input",
          title: "Copy to",
          value: row.name,
          hint: `In ${rel(dirname(row.abs)) || "."}/`,
          action: { type: "copy", from: row.abs, base: dirname(row.abs) }
        });
        return;
      case "delete": {
        const paths = this.targets(row);
        this.picked.clear();
        if (paths.length) this.dialog({
          kind: "confirm",
          title: `Delete ${paths.length === 1 ? rel(paths[0]) : `${paths.length} items`}?`,
          detail: "Their buffers in the tab's nvim close too.",
          action: { type: "request", request: request.delete(paths) }
        });
        return;
      }
      case "yank": {
        const paths = this.targets(row);
        this.picked.clear();
        return cx.spawn(async (cx2) => {
          const r = await fsOp(this.where(), request.yank(paths));
          if (r) notify5({ title: `Yanked ${r.count} item${r.count === 1 ? "" : "s"}`, level: "info", timeout: 2500 });
          cx2.notify();
        });
      }
      case "paste": {
        const dir = this.dirOf(row);
        if (!inside(dir, this.where().cwd)) {
          return this.dialog({
            kind: "confirm",
            title: "Paste outside this tab's folder?",
            detail: dir,
            action: { type: "request", request: { ...request.paste(dir), outside: true } }
          });
        }
        return cx.spawn(async () => {
          await fsOp(this.where(), request.paste(dir));
        });
      }
    }
  }
  // A mouse press anywhere in the tree (the e2e sends `herdr-nvim.click`).
  // GPUI has already given the tree the keyboard, but the app still counts
  // the pane before as focused and keeps its focus ring on it: it moves the
  // ring only when the app itself gives a mod the keyboard (`pane.go`). So a
  // press that brings the keyboard here asks the app for it that way.
  pressed(cx) {
    const terminal = this.drawnFocused ? null : nvimPanes(this.place?.tab)[0];
    if (!terminal) return;
    this.pressing = true;
    goToTree(terminal);
    cx.notify();
  }
  // The tree key's presses, as the tab's nvim wrote them (with its leader).
  async readTreeKey() {
    const keys = (await this.nvimState()).tree_key;
    this.treeKey = Array.isArray(keys) ? keys : TREE_KEY;
  }
  // Whether `k` is part of the tree key (a sequence, like space then e);
  // the whole of it hides the tree and gives nvim the keyboard, nvim staying.
  treeKeyPress(k) {
    const want = this.treeKey ?? TREE_KEY;
    const prefix = (seq2) => seq2.length <= want.length && seq2.every((x, i) => x === want[i]);
    let seq = [...this.pending ?? [], k];
    if (!prefix(seq)) seq = [k];
    this.pending = null;
    if (!want.length || !prefix(seq)) return false;
    if (seq.length < want.length) this.pending = seq;
    else this.hideToNvim();
    return true;
  }
  hideToNvim() {
    this.handover.cancel();
    const tab = this.place?.tab, p = panelState(layout2());
    if (tab && p?.files) run4(`herdr-nvim.toggle:${tab}`);
  }
  key(e, rows, cx) {
    if (!Number.isInteger(this.selected)) this.selected = 0;
    if (this.filter) return this.filterKey(e, rows, cx);
    const plain = !e.modifiers.platform && !e.modifiers.control && !e.modifiers.alt;
    const k = plain && e.key_char && e.key_char.trim() ? e.key_char : e.keystroke;
    if (this.treeKeyPress(k)) {
      cx.stop_propagation();
      return cx.notify();
    }
    const action = ACTIONS.get(k);
    if (!action) return;
    this.actions[action](rows[this.selected], rows, cx);
    cx.stop_propagation();
    cx.notify();
  }
  // What each key does (tree-keys.js names them).
  get actions() {
    const move = (rows, to) => {
      this.revealSeq = (this.revealSeq ?? 0) + 1;
      this.selected = Math.max(0, Math.min(rows.length - 1, to));
    };
    return {
      down: (_row, rows) => {
        this.revealing = null;
        move(rows, this.selected + 1);
      },
      up: (_row, rows) => {
        this.revealing = null;
        move(rows, this.selected - 1);
      },
      first: (_row, rows) => move(rows, 0),
      last: (_row, rows) => move(rows, rows.length - 1),
      open: (row, _rows, cx) => cx.spawn(async (cx2) => this.openRow(row, cx2)),
      close: (row, _rows, cx) => this.closeRow(row, cx),
      pick: (row, rows) => {
        if (row) {
          this.picked.has(row.abs) ? this.picked.delete(row.abs) : this.picked.add(row.abs);
          move(rows, this.selected + 1);
        }
      },
      add: (row, _rows, cx) => this.action("add", row, cx),
      rename: (row, _rows, cx) => this.action("rename", row, cx),
      move: (row, _rows, cx) => this.action("move", row, cx),
      copy: (row, _rows, cx) => this.action("copy", row, cx),
      delete: (row, _rows, cx) => this.action("delete", row, cx),
      yank: (row, _rows, cx) => this.action("yank", row, cx),
      paste: (row, _rows, cx) => this.action("paste", row, cx),
      systemOpen: (row) => {
        if (row) systemOpen(row.abs);
      },
      hidden: () => {
        this.model.showHidden = !this.model.showHidden;
      },
      ignored: () => {
        this.model.showIgnored = !this.model.showIgnored;
      },
      collapse: () => this.model.collapseAll(),
      reload: (_row, _rows, cx) => cx.spawn(async (cx2) => {
        await this.model.reload();
        cx2.notify();
      }),
      rootHere: (row, _rows, cx) => {
        if (row) this.setRoot(this.dirOf(row), cx);
      },
      rootUp: (_row, _rows, cx) => {
        if (this.model.root !== dirname(this.model.root)) this.setRoot(dirname(this.model.root), cx);
      },
      rootHome: (_row, _rows, cx) => {
        if (this.tabRoot) this.setRoot(this.tabRoot, cx);
      },
      help: () => {
        this.overlayOpen = true;
        openKeyHelp(this.treeKey ?? TREE_KEY);
      },
      find: () => {
        this.filter = { query: "", results: [], seq: 0, root: this.findRoot() };
        this.selected = 0;
      },
      leave: () => {
        this.handover.cancel();
        run4("pane.go", { direction: "left" });
      }
    };
  }
  // Typing finds files anywhere under the root (fff); ⏎ opens, Esc returns to the tree.
  filterKey(e, rows, cx) {
    const f = this.filter;
    const k = e.keystroke;
    if (k === "escape") this.filter = null;
    else if (k === "enter") {
      const row = rows[this.selected];
      this.filter = null;
      if (row) cx.spawn(async (cx2) => {
        await this.reveal(row.abs, cx2);
        await this.openRow(row, cx2);
      });
    } else if (k === "down" || k === "ctrl-n") this.selected = Math.min(rows.length - 1, this.selected + 1);
    else if (k === "up" || k === "ctrl-p") this.selected = Math.max(0, this.selected - 1);
    else {
      if (k === "backspace") f.query = f.query.slice(0, -1);
      else if (e.key_char && !e.modifiers.platform && !e.modifiers.control) f.query += e.key_char;
      else return;
      const seq = ++f.seq;
      cx.spawn(async (cx2) => {
        await cx2.sleep(FIND_PAUSE_MS);
        if (this.filter === f && f.seq === seq) await this.runFind(f, cx2);
      });
    }
    cx.stop_propagation();
    cx.notify();
  }
  // Where `/` searches: the root, but never above the tab's folder (⌫ may
  // have climbed to $HOME or /, a whole-disk index).
  findRoot() {
    const root = this.model.root, home3 = this.tabRoot;
    return home3 && !inside(root, home3) && inside(home3, root) ? home3 : root;
  }
  // One search at a time: keys typed while one runs make one more, for the
  // latest query, when it ends; only the latest query's results show.
  async runFind(f, cx) {
    if (f.busy) {
      f.again = true;
      return;
    }
    f.busy = true;
    do {
      f.again = false;
      const query = f.query;
      const results = query ? await findFiles(f.root, query) : [];
      if (this.filter !== f) return;
      if (!f.again) {
        f.results = results;
        this.selected = 0;
        cx.notify();
      }
    } while (f.again);
    f.busy = false;
  }
  // "Files", the tab's folder, and while the root is elsewhere the way back:
  // each step a click (or ~ / ⌫).
  header(t) {
    const badge = (on, label) => div6().px(4).rounded(4).text_size(10).text_color(on ? t.foreground : t.dim).bg(on ? t.selected : t.background).child(label);
    const root = this.model.root, home3 = this.tabRoot;
    const crumb = (id, label, path, current2) => div6().id(id).flex_none().max_w(140).truncate().text_size(12).text_color(current2 ? t.foreground : t.accent).when(!current2, (el) => el.cursor_pointer().hover((s) => s.text_color(t.foreground)).on_click((_e, cx) => this.setRoot(path, cx))).child(label);
    const crumbs = [];
    if (root && home3 && !same(root, home3)) {
      if (inside(root, home3)) {
        crumbs.push(crumb("crumb-home", basename(home3), home3, false));
        let path = home3;
        for (const part of relative(root, home3).split("/")) {
          path = child(path, part);
          crumbs.push(div6().flex_none().text_size(12).text_color(t.dim).child("/"));
          crumbs.push(crumb(`crumb-${path}`, part, path, same(path, root)));
        }
      } else {
        crumbs.push(crumb("crumb-root", root, root, true));
        crumbs.push(crumb("crumb-home", `\u21A9 ${basename(home3)}`, home3, false));
      }
    }
    return h_flex5().h(42).flex_none().px(14).gap(6).items_center().border_b(1).border_color(t.border).child(div6().flex_none().font_semibold().child("Files")).child(h_flex5().id("crumbs").flex_1().min_w(0).gap(4).items_center().overflow_hidden().when(!crumbs.length, (el) => el.child(div6().truncate().text_size(12).text_color(t.dim).child(root ? basename(root) : ""))).children(crumbs)).when(this.busy, (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.muted).spin(900))).child(badge(this.model.showHidden, "H")).child(badge(this.model.showIgnored, "I"));
  }
  // While nvim's file is outside the root: its name and where a click (or
  // cmd-shift-e) takes the tree.
  awayRow(t) {
    const { file, root } = this.away;
    return h_flex5().id("away").h(24).flex_none().px(14).gap(6).items_center().border_b(1).border_color(t.border).text_size(12).cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => cx.spawn(async (cx2) => this.jump(file, cx2))).child(div6().flex_none().max_w(160).truncate().text_color(t.accent).child(`\u2197 ${basename(file)}`)).child(div6().flex_1().min_w(0).truncate().text_color(t.dim).child(`in ${tilde(root, canonical(home2()))}`));
  }
  filterBar(t) {
    return h_flex5().h(30).flex_none().mx(6).mt(6).px(8).gap(6).items_center().rounded(7).border_1().border_color(t.accent).bg(t.surface).child(div6().text_color(t.accent).child("/")).child(div6().flex_1().min_w(0).truncate().child(this.filter.query)).child(div6().text_size(11).text_color(t.dim).child(`${this.filter.results.length}`));
  }
  row(r, i, t, focusedNow) {
    const mark = markOf(this.model.marks, r.abs);
    const markColor = mark === "A" ? t.ansi2 : mark === "D" || mark === "U" ? t.ansi1 : t.blocked;
    const dragged = this.picked.has(r.abs) ? [...this.picked] : [r.abs];
    return h_flex5().id(`row-${r.abs}`).drag_paths(dragged).h(28).flex_none().pl(8 + r.depth * 18).pr(8).gap(7).items_center().rounded(7).cursor_pointer().when(i === this.selected, (el) => el.bg(focusedNow ? t.selected : t.hover)).hover((s) => s.bg(t.hover)).child(r.dir ? svg(`mods/files/chevron-${this.model.open.has(r.abs) ? "down" : "right"}.svg`).size(12).flex_none().text_color(t.dim) : div6().w(12).flex_none()).child(svg(`mods/files/${r.dir ? "folder" : "file"}.svg`).size(14).flex_none().text_color(this.picked.has(r.abs) ? t.accent : t.muted)).child(div6().flex_1().min_w(0).truncate().text_color(r.ignored ? t.dim : r.abs === this.current ? t.accent : t.foreground).child(r.name)).when(this.picked.has(r.abs), (el) => el.child(div6().text_size(11).text_color(t.accent).child("\u25CF"))).when(Boolean(mark), (el) => el.child(div6().text_size(11).text_color(markColor).child(mark)));
  }
  scrollKey(row) {
    return `${this.filter ? "find" : `tree:${this.model.root}`}:${row?.abs}`;
  }
  // A click on a row (the list reports its key, the row's path): select it,
  // take the keyboard, open it.
  clicked(key2, cx) {
    const rows = this.rows(), at = rows.findIndex((r) => r.abs === key2);
    if (at < 0) return;
    this.selected = at;
    this.scrolledTo = this.scrollKey(rows[at]);
    this.handle.focus();
    cx.spawn(async (cx2) => this.openRow(rows[at], cx2));
  }
  render(cx) {
    this.follow(cx);
    if (this.stale) {
      this.stale = false;
      const gen = this.rootGen;
      cx.spawn(async (cx2) => {
        await this.model.reload().catch(() => {
        });
        if (this.rootGen === gen) cx2.notify();
      });
    }
    const reveal = shared7("herdr-nvim.reveal");
    if (reveal && reveal.n !== this.revealed) {
      this.revealed = reveal.n;
      if (reveal.tab === this.place?.tab) {
        cx.spawn(async (cx2) => reveal.path ? this.reveal(reveal.path, cx2, true) : this.revealCurrent(cx2, true));
      }
    }
    const t = theme6(), rows = this.rows(), focusedNow = this.handle.is_focused();
    this.drawnFocused = focusedNow;
    if (this.revealing && !this.filter) {
      const at = rows.findIndex((r) => r.abs === this.revealing);
      if (at >= 0) {
        this.selected = at;
        this.revealing = null;
      }
    }
    this.selected = Number.isInteger(this.selected) ? Math.min(this.selected, Math.max(0, rows.length - 1)) : 0;
    const key2 = rows[this.selected] ? this.scrollKey(rows[this.selected]) : null;
    if (key2 && key2 !== this.scrolledTo) {
      this.scrolledTo = key2;
      this.scroll.scroll_to_item(this.selected);
    }
    const empty = this.place?.machine ? `This space is on ${this.place.machine}; herdr-nvim runs nvim on this computer. Comments still work from your own nvim there, with herdr-nvim's Lua loaded.` : this.error ?? (this.filter ? this.filter.query ? "No match" : "Type to find a file" : !this.model.root ? "No folder" : this.model.entries.has(this.model.root) ? "No files" : "Loading files\u2026");
    return v_flex5().id("herdr-nvim-files").size_full().min_h(0).rounded(10).overflow_hidden().on_size_change(() => {
      const now = Date.now();
      if (now - (this.laidOutAt ?? 0) < 250) return;
      this.laidOutAt = now;
      setShared7("herdr-nvim.tree-laid-out", (shared7("herdr-nvim.tree-laid-out") ?? 0) + 1);
    }).bg(t.background).border_1().border_color(focusedNow ? t.accent : t.border).text_color(t.foreground).text_size(13).track_focus(this.handle).on_key_down((e, cx2) => this.key(e, this.rows(), cx2)).on_mouse_down("left", (_e, cx2) => this.pressed(cx2)).child(this.header(t)).when(Boolean(this.away), (el) => el.child(this.awayRow(t))).when(Boolean(this.filter), (el) => el.child(this.filterBar(t))).child(rows.length === 0 ? div6().flex_1().p(14).text_size(12).text_color(t.dim).child(empty) : div6().relative().flex_1().min_h(0).p(6).child(v_virtual_list(
      "herdr-nvim-tree",
      rows.length,
      28,
      (i) => rows[i].abs,
      (range) => rows.slice(range.start, range.end).map((r, k) => this.row(r, range.start + k, t, focusedNow))
    ).track_scroll(this.scroll).size_full().on_item_click((key3, cx2) => this.clicked(key3, cx2))).child(Scrollbar.vertical("herdr-nvim-tree").absolute().inset_0())).child(div6().flex_none().px(12).py(6).border_t(1).border_color(t.border).text_size(11).text_color(t.dim).child(HINT));
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim/main.js
var HerdrNvim = class extends View {
  init(_props, cx) {
    const { overlay, role, dialog, help, bar, preview, card } = props4() ?? {};
    if (preview) this.part = new Preview(props4(), cx);
    else if (bar) this.part = new PickBar();
    else if (help) this.part = new KeyHelp(cx);
    else if (dialog) this.part = new Dialog(cx);
    else if (card) this.part = new Card(cx);
    else if (overlay) {
      cx.spawn(async () => {
        const at = place(), p = panelState(layout3());
        const unhidden = Boolean(at) && unhideNvim(at.tab);
        const nvimOnly = await treeMode() === "nvim";
        if (unhidden) {
          if (!nvimOnly && p && !p.files) showFiles(p);
        } else if (nvimOnly) run5("herdr-nvim.files");
        else if (!p) await nvim("toggle", [], at);
        else if (p.files) hidePanel(p);
        else showFiles(p);
        closeOverlay4(overlay);
      });
    } else if (role === "sync") this.sync = new Sync(cx);
    else this.part = new Tree(cx);
  }
  // The view is gone: its part's loops end (the tree's and the preview's).
  async close() {
    this.part?.close?.();
  }
  render(cx) {
    if (this.part) return this.part.render(cx);
    this.sync?.look(cx);
    return div7();
  }
};
export {
  HerdrNvim as default
};
