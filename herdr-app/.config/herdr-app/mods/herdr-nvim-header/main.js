// herdr-app/vendor/herdr-nvim/herdr-nvim-header/main.js
import { div as div2 } from "gpui-kit";
import { h_flex as h_flex2 } from "gpui-base";
import { exec, panes as panes2, props as props2, readTextFile, run as run2, shared, spaces, terminals, theme as theme2, watchFolder } from "herdr";

// herdr-app/vendor/herdr-nvim/herdr-nvim-header/pane-base.js
import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, run, theme, home, layout } from "herdr";
function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter((child) => !child.hidden);
    children = [visible.find((child) => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) {
    const frame = paneFrame(child);
    if (frame) return frame;
  }
  return null;
}
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}
function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}
var Pane = class extends View {
  init() {
    this.hovered = false;
  }
  me() {
    return panes().find((p) => p.pane === props()?.pane);
  }
  button(t, id, icon2, command, args) {
    return div().id(id).p(3).rounded(4).text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => {
      cx.stop_propagation();
      run(command, args);
    }).child(svg(`mods/pane/${icon2}.svg`).size(14));
  }
  render(cx) {
    const t = theme();
    const p = this.me();
    if (!p) return div();
    const name = p.name || (p.program?.agent || p.program?.shell) && p.program.name || p.title || p.program?.name || "shell";
    const pic = icon(p.program, 14, t.dim);
    const st = p.status;
    const pane = p.pane;
    const bottom = paneFrame(layout())?.header?.position === "bottom";
    return h_flex().id(`pane-head-${pane}`).size_full().px(10).gap(8).items_center().bg(t.background).when(bottom, (el) => el.border_t(1)).when(!bottom, (el) => el.border_b(1)).border_color(t.border).text_size(12).on_hover((hovered, cx2) => {
      this.hovered = hovered;
      cx2.notify();
    }).on_click(() => run("pane.focus", { pane })).when(Boolean(pic), (el) => el.child(pic)).child(div().flex_none().truncate().max_w(260).font_medium().text_color(t.foreground).child(name)).child(div().flex_1().truncate().text_color(t.dim).child(folder(p.cwd))).when(st === "working", (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900))).when(st === "blocked", (el) => el.child(div().flex_none().px(6).h(18).flex().items_center().rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child("Needs you"))).when(st === "done", (el) => el.child(div().size(7).flex_none().rounded(4).bg(t.done))).when(this.hovered, (el) => el.child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane })).child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane })).child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane })).child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
};

// herdr-app/vendor/herdr-nvim/herdr-nvim-header/path.js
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
function dirname(path) {
  const root = rootOf(path);
  const cut = path.lastIndexOf("/");
  return cut < root.length ? root || path : path.slice(0, cut);
}
function basename(path) {
  return rootOf(path) === path ? path : path.slice(path.lastIndexOf("/") + 1);
}

// herdr-app/vendor/herdr-nvim/herdr-nvim-header/main.js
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
var kindOf = (path) => KINDS[/\.([^./]+)$/.exec(path ?? "")?.[1]?.toLowerCase()] ?? null;
var RETRY_MS = 2e3;
var Header = class extends Pane {
  init() {
    super.init();
    this.file = null;
    this.watching = null;
  }
  // The view is gone: its watch loop ends.
  async close(cx) {
    this.closed = true;
    await super.close?.(cx);
  }
  // What this pane is to herdr-nvim: {role: "nvim", tab} (the tab's nvim),
  // {role: "preview", tab, file}, or null.
  role() {
    const { pane, terminal } = props2() ?? {};
    if (terminal) {
      const tab = terminals().find((t) => t.address === terminal)?.labels?.["herdr-nvim.sidebar"];
      return tab ? { role: "nvim", tab, terminal } : null;
    }
    const p = panes2().find((x) => x.pane === pane);
    if (p?.terminal !== null || p?.mod !== "herdr-nvim") return null;
    return { role: "preview", tab: p.tab, file: (shared("herdr-nvim.previews") ?? {})[p.tab] ?? null };
  }
  // The preview's header names its file, as nvim's does.
  // (The shipped header's `me()`, if this app's version still has one: the
  // install copies whatever it ships as pane-base.js.)
  me() {
    const p = typeof super.me === "function" ? super.me() : null;
    const r = p && this.role();
    return r?.role === "preview" && r.file ? { ...p, title: `Preview \xB7 ${basename(r.file)}` } : p;
  }
  ctxOf(r) {
    const space = spaces().find((s) => s.tabs.some((t) => t.id === r.tab))?.id;
    return JSON.stringify({ space, tab: r.tab, terminal: r.terminal ?? null });
  }
  // nvim's file, followed: the first look asks `app-current` where the tab's
  // nvim writes it, then the header watches that file. A first look that
  // fails (nvim just starting, a slow moment) is tried again a little later.
  follow(r, cx) {
    if (this.watching) return;
    this.watching = "starting";
    cx.spawn(async (cx2) => {
      const out = await exec(bin(), ["app-current", "--ctx", this.ctxOf(r)]).catch(() => null);
      let at = null;
      try {
        at = out?.code === 0 ? JSON.parse(out.stdout) : null;
      } catch {
      }
      this.file = canonical(at?.file ?? null);
      cx2.notify();
      if (!at?.watch) {
        await cx2.sleep(RETRY_MS);
        this.watching = null;
        return cx2.notify();
      }
      const watch = canonical(at.watch);
      this.watching = watch;
      while (!this.closed) {
        const changed = (await watchFolder(dirname(watch))).map(canonical);
        if (this.closed) return;
        if (changed.length && !changed.some((p) => key(p).startsWith(key(watch)) || same(p, dirname(watch)))) continue;
        const text = await readTextFile(watch).catch(() => null);
        let file = null;
        try {
          file = canonical(text && JSON.parse(text).file || null);
        } catch {
        }
        if (file !== this.file) {
          this.file = file;
          cx2.notify();
        }
      }
    });
  }
  // herdr-nvim's controller (mods/herdr-nvim sync.js `startSwap`) does the
  // swap, so it knows the tab is mid-swap: Preview names the file, Source
  // names none.
  swap(r) {
    const file = r.role === "nvim" ? this.file : "";
    run2(`herdr-nvim.swap:${r.tab}:${encodeURIComponent(file ?? "")}`);
  }
  render(cx) {
    const head = super.render(cx);
    const r = this.role();
    if (r?.role === "nvim") this.follow(r, cx);
    const label = r?.role === "nvim" ? kindOf(this.file) ? "Preview" : null : r?.role === "preview" ? kindOf(r.file) === "image" ? "nvim" : "Source" : null;
    if (!label) return head;
    const t = theme2();
    return h_flex2().size_full().child(div2().flex_1().min_w(0).h_full().child(head)).child(
      h_flex2().flex_none().h_full().pr(8).pl(4).items_center().bg(t.background).border_b(1).border_color(t.border).child(
        div2().id(`hn-swap-${props2()?.pane}`).px(8).h(20).flex().items_center().rounded(5).border_1().border_color(t.border).text_size(11.5).font_medium().text_color(t.foreground).hover((s) => s.bg(t.hover)).on_click((_e, cx2) => {
          cx2.stop_propagation();
          this.swap(r);
        }).child(label)
      )
    );
  }
};
export {
  Header as default
};
