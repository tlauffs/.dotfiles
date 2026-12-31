// Worktree hub: list, open, create (plain or with an agent after setup),
// re-run setup, remove and prune. Remove delegates to the shipped worktree
// mod's dialog. Setup runs in a real terminal tab of the new space so it can
// stream logs, prompt, and outlive this dialog.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, Scrollbar } from "gpui-base";
import { run, props, closeOverlay, openOverlay, theme, spaces, panes, exec, home, focused, checking, appHome, readTextFile, knownAgents } from "herdr";

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

// $1 is the setup command; remaining "$@" is the agent argv (passed verbatim
// via "$@", never interpolated into shell source). When returning to a shell
// we exec fish ourselves with -C: an interactive fish config may run `clear`
// (wiping scrollback), and fish runs -C commands after config, so the status
// banner survives right above the prompt. Herdr's outer wrapper never resumes
// because exec replaces our shell.
const RUN_SETUP = [
  'setup="$1"; shift',
  'finish_shell() {',
  '  if command -v fish >/dev/null 2>&1; then exec env WT_LINE1="$1" WT_LINE2="$2" fish -i -C \'printf "\\n%s\\n%s\\n\\n" "$WT_LINE1" "$WT_LINE2"\'; fi',
  '  printf "\\n%s\\n%s\\n\\n" "$1" "$2"; exec "${SHELL:-bash}" -i',
  '}',
  'if [ -n "$setup" ]; then',
  '  log="$(mktemp "${TMPDIR:-/tmp}/herdr-wt-setup.XXXXXX.log")"',
  '  set -o pipefail',
  '  bash -c "$setup" 2>&1 | tee "$log"',
  '  code=$?',
  '  if [ "$code" -ne 0 ]; then finish_shell "Setup failed (exit $code)." "Full log: $log — fix and re-run setup, or start the agent yourself."; fi',
  'fi',
  'if [ "$#" -gt 0 ]; then exec "$@"; fi',
  'if [ -n "$setup" ]; then finish_shell "Setup finished." "Worktree ready. Full setup log: $log"; fi',
].join("\n");

// Copies each relative file $3.. from main ($1) to worktree ($2), never over
// an existing file. Paths travel in "$@" so spaces and quotes stay intact.
const COPY_FILES = 'src="$1"; dst="$2"; shift 2; for rel in "$@"; do if [ -e "$src/$rel" ] && [ ! -e "$dst/$rel" ] && [ ! -L "$dst/$rel" ]; then mkdir -p "$(dirname "$dst/$rel")" && cp -P "$src/$rel" "$dst/$rel"; fi; done';

const norm = (p) => String(p ?? "").replace(/\\/g, "/").replace(/\/+$/, "");
const isWin = (p) => /^[A-Za-z]:/.test(p);

function hint(t, key, what) {
  return h_flex().flex_none().gap(4).items_center()
    .child(div().text_color(t.accent).font_semibold().child(key))
    .child(div().text_color(t.dim).child(what));
}

function place(s, all = panes()) {
  if (!s) return null;
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return all.find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder || null;
}

const tilde = (path, userHome) => {
  if (!userHome) return path;
  const [p, h] = [norm(path), norm(userHome)];
  return p.startsWith(h) ? `~${p.slice(h.length)}` : path;
};

function spaceOf(path, all, on, spaceList, paneList) {
  const inside = (p, dir) => p === dir || p.startsWith(dir + "/");
  return spaceList.find((s) => (s.machine ?? null) === (on ?? null) && (() => {
    const at = place(s, paneList)?.replace(/\\/g, "/");
    if (!at || !inside(at, path)) return false;
    return !all.some((c) => c.path !== path && c.path.length > path.length && inside(at, c.path));
  })());
}

async function git(cwd, args, on, timeout) {
  try {
    const r = await exec("git", args, { cwd, on, ...(timeout === undefined ? {} : { timeout }) });
    return { ok: r.code === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? r.stdout ?? "").trim() };
  } catch (error) {
    return { ok: false, out: "", err: String(error?.message || error) };
  }
}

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
  const parts = main.split("/"), name = parts.at(-1) === ".bare" ? parts.at(-2) : parts.at(-1);
  return { top: top.out, main, name, linked: main !== top.out };
}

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
    out.push({ path, branch, detached: lines.some((l) => l === "detached"), prunable, locked, main: out.length === 0, at: branch ? (when.get(branch) ?? 0) : 0, dirty: false });
  }
  await Promise.all(out.map(async (c) => {
    if (c.prunable) return;
    // No index locks: agents may be running git in these worktrees right now.
    const s = await git(c.path, ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain"], on, 10_000);
    c.dirty = s.ok && s.out !== "";
  }));
  return out.sort((a, b) => b.main - a.main || b.at - a.at);
}

const slug = (branch) => {
  const normalized = branch.normalize("NFC");
  const name = normalized.replace(/[^\p{L}\p{M}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "");
  if (name) return name;
  let hash = 2166136261;
  for (const char of normalized) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return `branch-${(hash >>> 0).toString(16).padStart(8, "0")}`;
};

// Same root rule as the shipped worktree mod, so paths agree everywhere.
async function worktreeRoot(userHome) {
  let raw = null;
  try { raw = await readTextFile(`${appHome()}/settings.json`); } catch {}
  let parsed = {};
  try { parsed = raw ? JSON.parse(raw) : {}; } catch {}
  const directory = parsed?.worktrees?.directory ?? "~/.herdr/worktrees";
  if (typeof directory !== "string" || !directory.trim()) throw new Error("worktrees.directory must be a non-empty path.");
  let path = directory.replace(/\\/g, "/");
  if (path === "~" || path.startsWith("~/")) path = norm(userHome) + path.slice(1);
  if (!path.startsWith("/") && !/^[A-Za-z]:\//.test(path)) throw new Error("worktrees.directory must be an absolute path or start with ~/.");
  return path.replace(/\/+$/, "");
}

async function baseRefs(repo, on) {
  const head = await git(repo.main, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], on);
  const remoteRef = head.ok && head.out ? head.out : null;
  const remoteShort = remoteRef ? remoteRef.replace(/^[^/]+\//, "") : null;
  let localMain = null;
  for (const name of [remoteShort, "main", "master"].filter(Boolean)) {
    if ((await git(repo.main, ["show-ref", "--verify", "--quiet", `refs/heads/${name}`], on)).ok) { localMain = name; break; }
  }
  return [...new Set([localMain || "HEAD", "HEAD", ...(remoteRef ? [remoteRef] : [])])];
}

function fallbackAgents() {
  return [
    { key: "opencode", name: "OpenCode", run: ["opencode"] },
    { key: "pi", name: "Pi", run: ["pi"] },
  ];
}

async function loadAgents(on) {
  let list;
  try { list = await knownAgents({ on }); } catch { return fallbackAgents(); }
  const seen = new Set();
  const out = [];
  for (const a of list ?? []) {
    if (!a || a.installed === false || !Array.isArray(a.run) || !a.run.length) continue;
    const key = a.key || a.run[0];
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, name: a.name || key, run: a.run });
  }
  if (!out.length) return fallbackAgents();
  out.sort((a, b) => (a.key === "opencode" ? -1 : b.key === "opencode" ? 1 : 0));
  return out;
}

async function customSetupFor(mainPath) {
  let raw = null;
  try { raw = await readTextFile(`${appHome()}/wt.json`); } catch {}
  if (!raw) return null;
  try {
    const repos = JSON.parse(raw)?.repos;
    if (!repos || typeof repos !== "object") return null;
    const target = norm(mainPath).toLowerCase();
    for (const [key, val] of Object.entries(repos)) {
      if (norm(key).toLowerCase() !== target) continue;
      const setup = typeof val === "string" ? val : val?.setup;
      if (typeof setup === "string" && setup.trim()) return setup.trim();
    }
  } catch {}
  return null;
}

function installCommand(names) {
  if (names.includes("node_modules")) return "";
  if (names.includes("pnpm-lock.yaml")) return "pnpm install --frozen-lockfile --prefer-offline";
  if (names.includes("bun.lock") || names.includes("bun.lockb")) return "bun install --frozen-lockfile";
  if (names.includes("yarn.lock")) return "yarn install --immutable";
  if (names.includes("package-lock.json") || names.includes("npm-shrinkwrap.json")) return "npm ci --prefer-offline --no-audit --no-fund";
  return "";
}

async function defaultInstall(path, on) {
  if (isWin(path)) return "";
  try {
    // Ends with exit 0: a missing node_modules makes the last test exit 1 otherwise.
    const script = 'for f in pnpm-lock.yaml bun.lock bun.lockb yarn.lock package-lock.json npm-shrinkwrap.json; do [ -f "$f" ] && printf "%s\\n" "$f"; done; [ -d node_modules ] && printf "%s\\n" node_modules; exit 0';
    const r = await exec("sh", ["-c", script, "wt-lockfiles"], { cwd: path, on, timeout: 15_000 });
    if (r.code !== 0) return "";
    return installCommand((r.stdout ?? "").split("\n").map((s) => s.trim()).filter(Boolean));
  } catch { return ""; }
}

async function copyEnvFiles(repo, path, on) {
  if (isWin(path)) return;
  let include = null;
  try { include = await readTextFile(`${repo.main}/.worktreeinclude`, { on }); } catch {}
  let rels = [];
  if (include !== null) {
    const r = await exec("git", ["ls-files", "--others", "--ignored", "-z", "--exclude-from=.worktreeinclude", "--"], { cwd: repo.main, on, timeout: 20_000 });
    if (r.code === 0) rels = [...new Set((r.stdout ?? "").split("\0").filter((p) => p && !p.includes("\n")))].slice(0, 200);
  } else {
    rels = [".env", ".env.local"];
  }
  if (!rels.length) return;
  const checks = await Promise.all(rels.map(async (rel) => ((await git(repo.main, ["check-ignore", "-q", "--", rel], on, 10_000)).ok ? rel : null)));
  const ignored = checks.filter(Boolean);
  if (!ignored.length) return;
  await exec("sh", ["-c", COPY_FILES, "wt-copy", repo.main, path, ...ignored], { on, timeout: 30_000 });
}

// Initial prompt on argv avoids races with a still-booting TUI. opencode's
// positional arg is a directory, so it must use --prompt; pi takes messages
// after --. Herdr's native task param is used when there is no setup step.
function agentPromptArgv(agent, prompt) {
  if (!prompt) return agent.run;
  const bin = String(agent.run?.[0] || agent.key || "").split(/[\\/]/).pop();
  if (agent.key === "opencode" || bin === "opencode") return [...agent.run, "--prompt", prompt];
  if (agent.key === "pi" || bin === "pi") return [...agent.run, "--", prompt];
  return [...agent.run, prompt];
}

export default class Wt extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.closed = false;
    this.leaving = false;
    this.busy = false;
    this.busyText = "";
    this.error = "";
    this.notice = "";
    this.mode = "list";
    this.kind = "n";
    this.field = "branch";
    this.at = 0;
    this.baseIndex = 0;
    this.agentIndex = 0;
    this.repo = undefined;
    this.list = undefined;
    this.root = null;
    this.bases = ["HEAD"];
    this.agents = fallbackAgents();
    this.customSetup = null;
    this.makeInputs();
    const f = focused();
    this.spaceId = f?.space ?? null;
    this.folder = f?.cwd ?? null;
    this.on = spaces().find((s) => s.id === this.spaceId)?.machine ?? null;
    this.userHome = this.on ? null : home();
    if (!checking()) cx.spawn(async (cx) => this.load(cx));
  }

  close() {
    this.closed = true;
  }

  dismiss() {
    if (this.leaving) return;
    this.leaving = true;
    closeOverlay(props().overlay);
  }

  makeInputs() {
    this.branchInput = InputState.new({ value: "", placeholder: "branch name" });
    this.branchInput.on("change", (_e, cx) => { this.error = ""; cx.notify(); });
    this.branchInput.on("submit", (_e, cx) => this.submit(cx));
    this.branchInput.on("focus", (_e, cx) => { if (this.mode === "create") { this.field = "branch"; cx.notify(); } });
    this.promptInput = InputState.new({ value: "", placeholder: "first message for the agent (optional)" });
    this.promptInput.on("change", (_e, cx) => { cx.notify(); });
    this.promptInput.on("submit", (_e, cx) => this.submit(cx));
    this.promptInput.on("focus", (_e, cx) => { if (this.mode === "create") { this.field = "prompt"; cx.notify(); } });
  }

  async remoteHome() {
    let result;
    try { result = await exec("sh", ["-c", 'printf %s "$HOME"'], { on: this.on }); } catch {}
    if (!result || result.code !== 0 || !result.stdout.trim()) result = await exec("powershell.exe", ["-NoProfile", "-Command", "[Console]::Write($HOME)"], { on: this.on });
    if (result.code !== 0 || !result.stdout.trim()) throw new Error("Could not find the remote home folder.");
    return result.stdout.trim().replace(/\\/g, "/");
  }

  async load(cx) {
    this.error = "";
    try {
      if (this.on && this.userHome === null) this.userHome = await this.remoteHome();
      const folder = this.folder || place(spaces().find((s) => s.id === this.spaceId)) || this.userHome;
      const repo = await repoOf(folder, this.on);
      this.list = repo ? await checkouts(repo, this.on) : undefined;
      this.repo = repo;
      if (repo) {
        const [bases, agents, setup, rootDir] = await Promise.all([
          baseRefs(repo, this.on), loadAgents(this.on), customSetupFor(repo.main), worktreeRoot(this.userHome).catch(() => null),
        ]);
        this.bases = bases;
        this.agents = agents;
        this.customSetup = setup;
        this.root = rootDir;
      }
    } catch (error) {
      this.error = String(error?.message || error);
    }
    if (!this.closed) cx.notify();
  }

  async reload(cx) {
    if (!this.repo) return;
    try { this.list = await checkouts(this.repo, this.on); }
    catch (error) { this.error = String(error?.message || error); }
    this.at = Math.min(this.at, Math.max(0, (this.list ?? []).length - 1));
    if (!this.closed) cx.notify();
  }

  pick(c, cx) {
    if (!c || this.busy) return;
    return c.prunable ? this.prune(cx) : this.open(c);
  }

  open(c) {
    if (!c || c.prunable || this.leaving) return;
    const s = spaceOf(c.path, this.list ?? [], this.on, spaces(), panes());
    this.leaving = true;
    closeOverlay(props().overlay);
    if (s) run("space.select", { id: s.id });
    else run("space.new", { folder: c.path, machine: this.on ?? "" });
  }

  async prune(cx) {
    if (!this.repo || this.busy) return;
    this.busy = true;
    this.busyText = "pruning…";
    this.error = "";
    this.notice = "";
    cx.notify();
    const r = await git(this.repo.main, ["worktree", "prune"], this.on, 60_000);
    if (!r.ok) this.error = r.err || "git worktree prune failed.";
    this.busy = false;
    this.busyText = "";
    await this.reload(cx);
  }

  removeDialog(c) {
    if (!this.repo || this.busy || this.leaving) return;
    const s = spaceOf(c.path, this.list ?? [], this.on, spaces(), panes());
    this.leaving = true;
    closeOverlay(props().overlay);
    openOverlay({ mod: "worktree", kind: "dialog", width: 440, height: 260, props: { folder: c.path, machine: this.on, action: "remove", ...(s ? { space: s.id } : {}) } });
  }

  fields() {
    return this.kind === "a" ? ["branch", "base", "agent", "prompt"] : ["branch", "base"];
  }

  openCreate(kind, cx) {
    if (!this.repo) { this.error = "Focus a pane inside a git repository first."; return cx.notify(); }
    this.mode = "create";
    this.kind = kind;
    this.field = "branch";
    this.error = "";
    this.notice = "";
    this.baseIndex = 0;
    this.agentIndex = 0;
    this.makeInputs();
    this.focusField("branch", cx);
  }

  showList(cx) {
    this.mode = "list";
    this.error = "";
    this.notice = "";
    this.handle.focus();
    cx.notify();
  }

  focusField(name, cx) {
    this.field = name;
    cx.notify();
    if (checking()) return;
    cx.timer.after(16, () => {
      if (checking() || this.closed || this.leaving || this.mode !== "create" || this.field !== name) return;
      try {
        if (name === "branch") this.branchInput.focus();
        else if (name === "prompt") this.promptInput.focus();
        else this.handle.focus();
      } catch {}
    });
  }

  cycleOption(field, delta, cx) {
    if (field === "base" && this.bases.length) this.baseIndex = (this.baseIndex + delta + this.bases.length) % this.bases.length;
    if (field === "agent" && this.agents.length) this.agentIndex = (this.agentIndex + delta + this.agents.length) % this.agents.length;
    cx.notify();
  }

  stepField(delta, cx) {
    const fs = this.fields();
    const i = fs.indexOf(this.field);
    this.focusField(fs[(i + delta + fs.length) % fs.length], cx);
  }

  submit(cx) {
    if (this.busy || this.leaving || this.mode !== "create" || !this.repo) return;
    const branch = this.branchInput.value().trim();
    if (!branch || /\s/.test(branch)) {
      this.error = branch ? "Branch name can't contain spaces." : "Type a branch name.";
      this.focusField("branch", cx);
      return;
    }
    if ((this.list ?? []).some((c) => c.branch === branch)) {
      this.error = "That branch already has a worktree — Esc and ↵ on its row to open it.";
      return cx.notify();
    }
    const repo = this.repo;
    const base = this.bases[this.baseIndex] || "HEAD";
    const agent = this.agents[this.agentIndex] || this.agents[0] || fallbackAgents()[0];
    const task = this.promptInput.value().trim();
    const kind = this.kind;
    this.busy = true;
    this.busyText = "creating worktree…";
    this.error = "";
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const rootDir = this.root || await worktreeRoot(this.userHome);
        const path = `${rootDir}/${repo.name}/${slug(branch)}`;
        const exists = (await git(repo.main, ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`], this.on)).ok;
        const add = exists ? ["worktree", "add", path, branch] : ["worktree", "add", "-b", branch, path, base];
        const r = await git(repo.main, add, this.on, 600_000);
        if (!r.ok) throw new Error(r.err || "git worktree add failed.");

        if (!this.closed) { this.busyText = "copying local files…"; cx.notify(); }
        await copyEnvFiles(repo, path, this.on).catch(() => {});
        const setupCmd = this.customSetup || await defaultInstall(path, this.on);
        if (this.closed || this.leaving) return;

        const args = { folder: path, machine: this.on ?? "" };
        if (kind === "a") {
          const prompt = task ? `You are working in a git worktree on branch \`${branch}\` (${path}). Keep your edits inside this worktree.\n\n${task}` : "";
          if (!setupCmd) {
            args.argv = agent.run;
            if (prompt) args.task = prompt;
          } else if (!isWin(path)) {
            args.argv = ["bash", "-c", RUN_SETUP, "wt-run", setupCmd, ...agentPromptArgv(agent, prompt)];
          } else {
            args.argv = agent.run;
            if (prompt) args.task = prompt;
          }
        } else if (setupCmd && !isWin(path)) {
          args.argv = ["bash", "-c", RUN_SETUP, "wt-run", setupCmd];
        }
        // Close and run synchronously in one tick: closing an overlay cancels
        // its remaining cx.spawn tasks.
        this.leaving = true;
        closeOverlay(props().overlay);
        run("space.new", args);
      } catch (error) {
        if (this.closed || this.leaving) return;
        this.busy = false;
        this.busyText = "";
        this.error = String(error?.message || error);
        cx.notify();
      }
    });
  }

  runSetup(c, cx) {
    if (!this.repo || !c || c.prunable || this.busy || this.leaving) return;
    this.busy = true;
    this.busyText = "preparing setup…";
    this.error = "";
    this.notice = "";
    cx.notify();
    cx.spawn(async (cx) => {
      const setupCmd = this.customSetup || await defaultInstall(c.path, this.on);
      if (this.closed || this.leaving) return;
      if (!setupCmd || isWin(c.path)) {
        this.busy = false;
        this.busyText = "";
        this.notice = setupCmd ? "Setup tabs run bash on Unix checkouts only." : "No setup to run (no wt.json setup for this repo, and no pending dependency install).";
        return cx.notify();
      }
      const s = spaceOf(c.path, this.list ?? [], this.on, spaces(), panes());
      const argv = ["bash", "-c", RUN_SETUP, "wt-run", setupCmd];
      this.leaving = true;
      closeOverlay(props().overlay);
      if (s) run("tab.new", { name: "setup", space: s.id, folder: c.path, argv });
      else run("space.new", { folder: c.path, machine: this.on ?? "", argv });
    });
  }

  key(e, cx) {
    if (this.closed || this.leaving) return;
    return this.mode === "create" ? this.keyCreate(e, cx) : this.keyList(e, cx);
  }

  keyList(e, cx) {
    const m = e.modifiers ?? {};
    const plain = !m.control && !m.alt && !m.platform && !m.shift;
    const k = e.key;
    const ch = plain ? (e.key_char ?? k) : null;
    const rows = this.list ?? [];
    const used = (fn) => { cx.stop_propagation(); fn(); };

    if (k === "escape" || ch === "q") return used(() => this.dismiss());
    if (k === "down" || ch === "j") return used(() => { if (rows.length) { this.at = (this.at + 1) % rows.length; cx.notify(); } });
    if (k === "up" || ch === "k") return used(() => { if (rows.length) { this.at = (this.at + rows.length - 1) % rows.length; cx.notify(); } });
    if (this.busy) return;
    if (k === "enter") return used(() => this.pick(rows[this.at], cx));
    if (ch === "n") return used(() => this.openCreate("n", cx));
    if (ch === "a") return used(() => this.openCreate("a", cx));
    if (ch === "s") return used(() => this.runSetup(rows[this.at], cx));
    if (ch === "d") return used(() => {
      const c = rows[this.at];
      if (!this.repo || !c) return;
      if (c.main) { this.error = "That's the main checkout — it can't be removed."; return cx.notify(); }
      if (c.prunable) { this.error = "Stale record — press p to prune it."; return cx.notify(); }
      return this.removeDialog(c);
    });
    if (ch === "p") return used(() => this.prune(cx));
  }

  keyCreate(e, cx) {
    const m = e.modifiers ?? {};
    if (e.key === "escape") { cx.stop_propagation(); this.dismiss(); return; }
    if (this.busy) return;
    if (e.key === "tab" && !m.control && !m.alt && !m.platform) {
      cx.stop_propagation();
      this.stepField(m.shift ? -1 : 1, cx);
      return;
    }
    if (this.field === "base" || this.field === "agent") {
      const field = this.field;
      if (e.key === "left") { cx.stop_propagation(); this.cycleOption(field, -1, cx); }
      else if (e.key === "right") { cx.stop_propagation(); this.cycleOption(field, 1, cx); }
      else if (e.key === "up") { cx.stop_propagation(); this.stepField(-1, cx); }
      else if (e.key === "down") { cx.stop_propagation(); this.stepField(1, cx); }
      else if (e.key === "space") { cx.stop_propagation(); this.cycleOption(field, 1, cx); }
      else if (e.key === "enter") { cx.stop_propagation(); this.submit(cx); }
      else if (e.key === "q") { cx.stop_propagation(); this.showList(cx); }
    }
  }

  fieldLabel(t, text, name) {
    const active = this.field === name;
    return div().text_size(10.5).font_semibold().text_color(active ? t.accent : t.dim).child(text);
  }

  inputLine(t, input) {
    return Input.new(input).h(24).w_full().text_size(14).text_color(t.foreground);
  }

  optionField(t, label, name, value) {
    const active = this.field === name;
    return h_flex()
      .id(`wt-opt-${name}`)
      .h(24)
      .items_center()
      .gap(8)
      .cursor_pointer()
      .on_click((_e, cx) => { this.focusField(name, cx); this.cycleOption(name, 1, cx); })
      .child(div().flex_none().text_size(12).text_color(active ? t.accent : t.muted).child("‹"))
      .child(div().min_w(0).truncate().text_color(t.foreground).font_medium().child(value))
      .child(div().flex_none().text_size(12).text_color(active ? t.accent : t.muted).child("›"))
      .child(div().flex_1())
      .child(div().flex_none().text_size(10.5).text_color(t.dim).child(label));
  }

  footerBand(t, hints, tail) {
    const bar = h_flex().flex_none().h(36).px(12).gap(12).items_center().border_t_1().border_color(t.border).text_size(11);
    if (this.busy) {
      return bar
        .child(div().flex_none().frames(FRAMES, 90))
        .child(div().text_color(t.muted).child(this.busyText || "working…"));
    }
    return bar
      .children(hints.map(([k, label]) => hint(t, k, label)))
      .child(div().flex_1())
      .children(tail);
  }

  renderCreate(t) {
    const r = this.repo;
    const isAgent = this.kind === "a";
    const base = this.bases[this.baseIndex] || "HEAD";
    const agent = this.agents[this.agentIndex] || this.agents[0];
    const typed = this.branchInput.value().trim();
    const preview = this.root && r ? tilde(`${this.root}/${r.name}/${slug(typed || "branch")}`, this.userHome ?? "") : "";
    const selectorFocused = this.field === "base" || this.field === "agent";
    const hints = selectorFocused
      ? [["⇥", "next field"], ["←→", "change"], ["↵", "create"]]
      : [["⇥", "next field"], ["↵", "create"]];
    const back = div()
      .id("wt-back")
      .flex_none()
      .text_color(t.muted)
      .cursor_pointer()
      .hover((s) => s.text_color(t.foreground))
      .on_click((_e, cx) => { if (!this.busy) this.showList(cx); })
      .child("‹ list");
    const tail = [back, hint(t, "esc", "close")];

    return v_flex()
      .size_full()
      .min_h(0)
      .child(
        h_flex().flex_none().h(44).px(14).gap(8).items_center().border_b_1().border_color(t.border)
          .child(svg("mods/workspace-chrome/plus.svg").size(14).flex_none().text_color(t.accent))
          .child(div().font_semibold().text_color(t.foreground).child(isAgent ? "New worktree + agent" : "New worktree"))
          .child(div().flex_1())
          .child(div().flex_none().text_size(11).text_color(t.muted).child(r ? r.name : "")),
      )
      .child(
        v_flex().flex_1().min_h(0)
          .child(
            v_flex().flex_none().px(14).pt(10).pb(9).gap(4).border_b_1().border_color(t.border)
              .child(this.fieldLabel(t, "BRANCH", "branch"))
              .child(this.inputLine(t, this.branchInput))
              .when(Boolean(preview), (el) =>
                el.child(
                  h_flex().gap(6).items_center()
                    .child(svg("mods/workspace-chrome/folder.svg").size(11).flex_none().text_color(t.dim))
                    .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(preview)),
                )),
          )
          .child(
            h_flex().flex_none().border_b_1().border_color(t.border)
              .child(
                v_flex().flex_1().min_w(0).px(14).py(9).gap(6)
                  .child(this.fieldLabel(t, "BASE", "base"))
                  .child(this.optionField(t, "base ref", "base", base)),
              )
              .when(isAgent, (el) =>
                el.child(
                  v_flex().flex_1().min_w(0).px(14).py(9).gap(6).border_l_1().border_color(t.border)
                    .child(this.fieldLabel(t, "AGENT", "agent"))
                    .child(this.optionField(t, "installed", "agent", agent?.name ?? "OpenCode")),
                )),
          )
          .when(isAgent, (el) =>
            el.child(
              v_flex().flex_none().px(14).py(9).gap(4).border_b_1().border_color(t.border)
                .child(this.fieldLabel(t, "TASK (OPTIONAL)", "prompt"))
                .child(this.inputLine(t, this.promptInput)),
            ))
          .child(div().flex_1())
          .when(Boolean(this.error), (el) => el.child(div().flex_none().px(14).pb(10).text_size(11.5).text_color(t.blocked).child(this.error)))
          .when(!this.error, (el) =>
            el.child(div().flex_none().px(14).pb(10).text_size(11).text_color(t.dim).child(
              isAgent
                ? "Env files copy first; the agent starts after setup exits 0. Existing branches check out as-is."
                : "Env files copy first; setup runs in Tab 1 before your shell. Existing branches check out as-is.",
            )),
          ),
      )
      .child(this.footerBand(t, hints, tail));
  }

  renderList(t) {
    const r = this.repo;
    const rows = this.list ?? [];
    const prunable = rows.filter((c) => c.prunable).length;
    const row = (c, i) => {
      const on = i === this.at;
      const there = spaceOf(c.path, rows, this.on, spaces(), panes());
      const badge = (text, color) => div().flex_none().text_size(11).text_color(color).child(text);
      return v_flex()
        .id(`wt-hub-${i}`)
        .flex_none()
        .px(12)
        .py(7)
        .gap(2)
        .border_l_2()
        .border_color(on ? t.accent : t.background)
        .cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
        .on_click((_e, cx) => this.pick(c, cx))
        .child(
          h_flex()
            .gap(8)
            .items_center()
            .child(svg("mods/workspace-chrome/branch.svg").size(11).flex_none().text_color(c.main ? t.dim : t.muted))
            .child(div().flex_1().min_w(0).truncate().font_medium().text_color(t.foreground).child(c.branch ?? (c.detached ? "detached" : "unknown")))
            .when(c.main, (el) => el.child(badge("main", t.dim)))
            .when(Boolean(there), (el) => el.child(badge("open", t.accent)))
            .when(c.dirty, (el) => el.child(badge("dirty", t.muted)))
            .when(c.prunable, (el) => el.child(badge("prunable", t.blocked)))
            .when(Boolean(c.locked), (el) => el.child(badge(c.locked === "locked" ? "locked" : `locked: ${c.locked.slice(7)}`, t.dim))),
        )
        .child(div().pl(19).truncate().text_size(11).text_color(t.muted).child(tilde(c.path, this.userHome ?? "")));
    };
    const count = r ? `${rows.length} checkout${rows.length === 1 ? "" : "s"}${prunable ? ` · ${prunable} prunable` : ""}` : "";
    const hints = [["↑↓", "move"], ["↵", "open"], ["n", "new"], ["a", "agent"], ["s", "setup"], ["d", "remove"], ["p", "prune"]];
    const tail = [hint(t, "esc", "close")];

    return v_flex()
      .size_full()
      .min_h(0)
      .child(
        h_flex().flex_none().h(44).px(14).gap(8).items_center().border_b_1().border_color(t.border)
          .child(svg("mods/workspace-chrome/branch.svg").size(14).flex_none().text_color(t.muted))
          .child(div().flex_none().font_semibold().text_color(t.foreground).child("Worktrees"))
          .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(r ? r.name : ""))
          .child(div().flex_none().text_size(11).text_color(t.dim).child(count)),
      )
      .when(r === undefined, (el) => el.child(div().flex_1().p(14).text_size(12).text_color(t.dim).child("Loading…")))
      .when(r === null && !this.error, (el) =>
        el.child(
          v_flex().flex_1().p(14).items_center().justify_center()
            .child(div().text_size(12).text_color(t.muted).child(
              this.folder ? `${tilde(this.folder, this.userHome ?? "")} is not in a git repository.`
                : "No focused pane — focus one inside a repository first.")),
        ))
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
                .gap(0)
                .children(rows.map(row))
                .when(rows.length === 0, (el2) => el2.child(div().p(14).text_color(t.muted).child("No checkouts."))),
            )
            .child(Scrollbar.vertical("wt-hub-list").absolute().inset_0()),
        ))
      .when(Boolean(r === null && this.error), (el) => el.child(div().flex_1()))
      .when(Boolean(this.error), (el) => el.child(div().flex_none().px(14).py(8).text_size(11.5).text_color(t.blocked).child(this.error)))
      .when(Boolean(this.notice), (el) => el.child(div().flex_none().px(14).py(8).text_size(11).text_color(t.muted).child(this.notice)))
      .child(this.footerBand(t, hints, tail));
  }

  render() {
    const t = theme();
    const panel = v_flex()
      .w(640)
      .h(460)
      .min_h(0)
      .rounded(12)
      .overflow_hidden()
      .shadow_2xl()
      .bg(t.background)
      .border_1()
      .border_color(t.border)
      .text_size(13)
      .child(this.mode === "create" ? this.renderCreate(t) : this.renderList(t));
    return h_flex()
      .id("wt-hub")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full()
      .justify_center()
      .items_center()
      .child(panel);
  }
}
