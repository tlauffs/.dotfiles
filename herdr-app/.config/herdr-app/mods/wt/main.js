// Worktree hub: keyboard access to a repo's worktrees. Opened with mod.open
// (no props) — it finds the repo from the focused pane. Listing, opening and
// pruning run here; creating and removing delegate to the shipped worktree
// mod's dialogs (the same openOverlay call the menu mod makes), so their
// branch checks, dirty/unpushed/lock warnings and forced-removal handling
// stay in one place.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, Scrollbar } from "gpui-base";
import { run, props, closeOverlay, openOverlay, theme, spaces, panes, exec, home, focused } from "herdr";

// Where a space is now: its first terminal's live folder, else where it was made.
function place(s, all = panes()) {
  if (!s) return null;
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return all.find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder || null;
}

// Home as ~ (git says C:/Users/x where Windows says C:\Users\x).
const tilde = (path, userHome) => {
  const [p, h] = [path, userHome].map((s) => s.replace(/\\/g, "/"));
  return p.startsWith(h) ? `~${p.slice(h.length)}` : path;
};

// The space showing a checkout: its first terminal is in it (the deepest checkout wins).
function spaceOf(path, all, on, spaceList, paneList) {
  const inside = (p, dir) => p === dir || p.startsWith(dir + "/");
  return spaceList.find((s) => (s.machine ?? null) === (on ?? null) && (() => {
    const at = place(s, paneList)?.replace(/\\/g, "/");
    if (!at || !inside(at, path)) return false;
    return !all.some((c) => c.path !== path && c.path.length > path.length && inside(at, c.path));
  })());
}

async function git(cwd, args, on, timeout) {
  const r = await exec("git", args, { cwd, on, ...(timeout === undefined ? {} : { timeout }) });
  return { ok: r.code === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? r.stdout ?? "").trim() };
}

// The repo a folder belongs to: its main checkout and name, and whether
// the folder is itself a linked worktree. null outside git.
async function repoOf(folder, on) {
  const [top, common] = await Promise.all([
    git(folder, ["rev-parse", "--show-toplevel"], on),
    git(folder, ["rev-parse", "--path-format=absolute", "--git-common-dir"], on),
  ]);
  if (!top.ok) {
    if (/^fatal: not a git repository\b/i.test(top.err)) return null;
    throw new Error(top.err || "git rev-parse --show-toplevel failed.");
  }
  if (!common.ok) throw new Error(common.err || "git rev-parse --git-common-dir failed.");
  const main = common.out.endsWith("/.git") ? common.out.slice(0, -5) : common.out;
  // A bare repo hidden beside its worktrees (<project>/.bare) is named after its project.
  const parts = main.split("/"), name = parts.at(-1) === ".bare" ? parts.at(-2) : parts.at(-1);
  return { top: top.out, main, name, linked: main !== top.out };
}

// Every checkout of a repo, main first, then the most recently committed.
// Prunable records are kept and flagged — their folder is gone, and the hub
// offers to prune them (the worktree mod's own lists hide them).
async function checkouts(repo, on) {
  const [list, refs] = await Promise.all([
    git(repo.main, ["worktree", "list", "--porcelain"], on),
    git(repo.main, ["for-each-ref", "--format=%(refname:short)%09%(committerdate:unix)", "refs/heads"], on),
  ]);
  if (!list.ok) throw new Error(list.err || "git worktree list failed.");
  const when = new Map(refs.out.split("\n").map((l) => l.split("\t")).map(([b, at]) => [b, Number(at) || 0]));
  const out = [];
  for (const block of list.out.split(/\n\n+/)) {
    const lines = block.split("\n");
    const path = lines.find((l) => l.startsWith("worktree "))?.slice(9);
    if (!path || lines.some((l) => l === "bare")) continue;
    const prunable = lines.some((l) => l.startsWith("prunable"));
    const locked = lines.find((l) => l === "locked" || l.startsWith("locked ")) ?? null;
    const branch = lines.find((l) => l.startsWith("branch "))?.slice(7).replace(/^refs\/heads\//, "") ?? null;
    out.push({ path, branch, detached: lines.some((l) => l === "detached"), prunable, locked, main: out.length === 0, at: branch ? (when.get(branch) ?? 0) : 0 });
  }
  return out.sort((a, b) => b.main - a.main || b.at - a.at);
}

export default class Wt extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus(); // the root is mounted from the first frame: keep the keyboard here while loading
    this.at = 0;
    this.busy = false;
    this.error = "";
    this.repo = undefined; // undefined: looking, null: not in git
    this.list = undefined; // the checkouts, once read
    const f = focused();
    this.spaceId = f?.space ?? null;
    this.folder = f?.cwd ?? null;
    this.on = spaces().find((s) => s.id === this.spaceId)?.machine ?? null;
    this.userHome = this.on ? null : home();
    cx.spawn(async (cx) => this.load(cx));
  }

  async load(cx) {
    this.error = "";
    try {
      if (this.on && this.userHome === null) {
        // The remote home, as the worktree mod finds it.
        let result;
        try { result = await exec("sh", ["-c", 'printf %s "$HOME"'], { on: this.on }); } catch {}
        if (!result || result.code !== 0 || !result.stdout.trim()) result = await exec("powershell.exe", ["-NoProfile", "-Command", "[Console]::Write($HOME)"], { on: this.on });
        if (result.code !== 0 || !result.stdout.trim()) throw new Error("Could not find the remote home folder.");
        this.userHome = result.stdout.trim().replace(/\\/g, "/");
      }
      const folder = this.folder || place(spaces().find((s) => s.id === this.spaceId)) || this.userHome;
      const repo = await repoOf(folder, this.on);
      this.list = repo ? await checkouts(repo, this.on) : undefined;
      this.repo = repo;
    } catch (error) {
      this.error = String(error);
    }
    cx.notify();
  }

  async reload(cx) {
    if (!this.repo) return;
    try { this.list = await checkouts(this.repo, this.on); }
    catch (error) { this.error = String(error); }
    this.at = Math.min(this.at, Math.max(0, (this.list ?? []).length - 1));
    cx.notify();
  }

  close() {
    closeOverlay(props().overlay);
  }

  // Enter, or a click on a row: open the checkout, or prune when its record is stale.
  pick(c, cx) {
    if (!c) return;
    return c.prunable ? this.prune(cx) : this.open(c);
  }

  open(c) {
    if (!c || c.prunable) return;
    this.close();
    const s = spaceOf(c.path, this.list ?? [], this.on, spaces(), panes());
    if (s) run("space.select", { id: s.id });
    else run("space.new", { folder: c.path, machine: this.on ?? "" });
  }

  async prune(cx) {
    if (!this.repo || this.busy) return;
    this.busy = true;
    this.error = "";
    cx.notify();
    const r = await git(this.repo.main, ["worktree", "prune"], this.on, 60_000);
    this.busy = false;
    if (!r.ok) this.error = r.err || "git worktree prune failed.";
    else await this.reload(cx);
    cx.notify();
  }

  // Create and remove run in the shipped worktree mod's dialogs, opened the
  // way the menu mod opens them. The hub closes first: one dialog at a time.
  dialog(action, c) {
    this.close();
    this.error = "";
    const p = action === "new"
      ? (this.spaceId ? { space: this.spaceId, action } : { folder: this.folder, machine: this.on, action })
      : (() => {
          const s = spaceOf(c.path, this.list ?? [], this.on, spaces(), panes());
          return { folder: c.path, machine: this.on, action, ...(s ? { space: s.id } : {}) };
        })();
    openOverlay({ mod: "worktree", kind: "dialog", width: 440, height: 260, props: p });
  }

  key(e, cx) {
    cx.stop_propagation();
    const m = e.modifiers;
    const plain = !m.control && !m.alt && !m.platform;
    const k = plain ? (e.key_char ?? e.key) : e.key;
    const rows = this.list ?? [];
    if (k === "escape" || k === "q") return this.close();
    if (k === "down" || k === "j") {
      if (rows.length) this.at = (this.at + 1) % rows.length;
      return cx.notify();
    }
    if (k === "up" || k === "k") {
      if (rows.length) this.at = (this.at + rows.length - 1) % rows.length;
      return cx.notify();
    }
    if (k === "enter") return this.pick(rows[this.at], cx);
    if (k === "n") {
      if (!this.repo) { this.error = "Focus a pane inside a git repository first."; return cx.notify(); }
      return this.dialog("new");
    }
    if (k === "d") {
      const c = rows[this.at];
      if (!this.repo || !c) return;
      if (c.main) { this.error = "That's the main checkout — it can't be removed."; return cx.notify(); }
      if (c.prunable) { this.error = "Stale record — press p to prune it."; return cx.notify(); }
      return this.dialog("remove", c);
    }
    if (k === "p") return this.prune(cx);
  }

  render() {
    const t = theme();
    const r = this.repo;
    const rows = this.list ?? [];
    const prunable = rows.filter((c) => c.prunable).length;
    const row = (c, i) => {
      const on = i === this.at;
      const there = spaceOf(c.path, rows, this.on, spaces(), panes());
      return v_flex()
        .id(`wt-hub-${i}`)
        .flex_none()
        .h(44)
        .px(10)
        .justify_center()
        .rounded(7)
        .cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
        .on_click((_e, cx) => this.pick(c, cx))
        .child(
          h_flex()
            .gap(8)
            .items_center()
            .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(c.branch ?? (c.detached ? "detached" : "unknown")))
            .when(c.main, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("main checkout")))
            .when(Boolean(there), (el) => el.child(div().flex_none().text_size(11).text_color(t.accent).child("open")))
            .when(c.prunable, (el) => el.child(div().flex_none().text_size(11).text_color(t.blocked).child("prunable")))
            .when(Boolean(c.locked), (el) => el.child(div().flex_none().text_size(11).text_color(t.muted).child(c.locked === "locked" ? "locked" : `locked: ${c.locked.slice(7)}`))),
        )
        .child(div().truncate().text_size(11.5).text_color(t.dim).child(tilde(c.path, this.userHome ?? "")));
    };
    const count = `${rows.length} checkout${rows.length === 1 ? "" : "s"}${prunable ? ` · ${prunable} prunable` : ""}`;
    return v_flex()
      .id("wt-hub")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full()
      .p(16)
      .gap(10)
      .bg(t.popover)
      .text_size(13)
      .child(h_flex().justify_between()
        .child(div().font_semibold().text_color(t.foreground).child(r ? `Worktrees of ${r.name}` : "Worktrees"))
        .child(div().text_size(11).text_color(t.dim).child(r ? count : "")))
      .when(r === undefined, (el) => el.child(div().text_color(t.muted).child("…")))
      .when(r === null && !this.error, (el) => el.child(div().text_color(t.muted).child(
        this.folder ? `${tilde(this.folder, this.userHome ?? "")} is not in a git repository.`
          : "No focused pane — focus one inside a repository first.")))
      .when(Boolean(this.error), (el) => el.child(div().text_color(t.blocked).child(this.error)))
      .when(Boolean(r && this.list), (el) =>
        el.child(
          div()
            .relative()
            .flex_1()
            .min_h(0)
            .child(
              v_flex()
                .id("wt-hub-list")
                .size_full()
                .overflow_y_scroll()
                .children(rows.map(row))
                .when(rows.length === 0, (el2) => el2.child(div().p(10).text_color(t.dim).child("No checkouts."))),
            )
            .child(Scrollbar.vertical("wt-hub-list").absolute().inset_0()),
        ))
      .child(h_flex().justify_end().text_size(11).text_color(t.dim).gap(6)
        .when(this.busy, (el) => el.child(div().frames(["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"], 90)))
        .child(this.busy ? "pruning…" : r && this.list ? "↑↓ jk choose · ↵ open · n new · d remove · p prune · esc close" : "esc close"));
  }
}
