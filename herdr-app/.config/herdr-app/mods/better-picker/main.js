// Jump: a Telescope-style switcher and agent dashboard for Herdr.
// Two modes toggled by Tab or the prompt-bar switch: Spaces (pinned/recents/tree
// search across spaces, worktrees, tabs and agents, plus per-host New space
// actions) and Agents (priority-sorted agent dashboard). Enter jumps (or creates
// a space on an action row), Ctrl+R renames inline without closing, pins
// persist in jump.json (slot pins) or Herdr's native agent pins (Agents view).
// Preview shows metadata plus a live text snapshot of the target terminal.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import {
  spaces, panes, agents, machines, focused, run, props, closeOverlay, readTextFile,
  writeTextFile, appHome, home, exec, hc, checking, theme, settings, shared,
  setShared, terminalRows,
} from "herdr";

const STORE_FILE = "jump.json";
const ROW_H = 30;
const HEAD_H = 26;
const PROMPT_H = 52;
const FOOT_H = 34;
const MAX_PINS = 9;
const MAX_RECENTS = 6;
const RECENT_HISTORY = 12;
const SNAP_POLL_MS = 300;
const SNAP_FALLBACK_MS = 700;
const SNAP_LINES = 96;

let tabBindingsBound = false;

const SPIN = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const WORDS = { working: "working", blocked: "needs you", done: "finished", idle: "idle" };
const AGENT_RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
const AGENT_SECTIONS = [
  { rank: 4, title: "Needs you" },
  { rank: 3, title: "Done" },
  { rank: 2, title: "Working" },
  { rank: 1, title: "Idle" },
];

// Space colors match the picker and sidebar: stored by space id in shared "space.colors".
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
const PROJECT_COLORS = ["ansi6", "ansi3", "ansi4", "ansi5", "ansi2", "ansi1"];


function cleanTitle(s) {
  return (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").replace(/^\[[!. ]+\] /, "").trim();
}

function byName(a, b) {
  const x = String(a ?? "").toLowerCase(), y = String(b ?? "").toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

function tilde(path, userHome) {
  const p = String(path ?? "").replace(/\\/g, "/");
  const h = String(userHome ?? "").replace(/\\/g, "/");
  return h && p.startsWith(h) ? `~${p.slice(h.length)}` : p;
}

function spaceColors() {
  const ids = new Set(spaces().map((s) => s.id));
  const current = shared("space.colors");
  const kept = Object.fromEntries(Object.entries(current ?? {}).filter(([id]) => ids.has(id)));
  let changed = Object.keys(kept).length !== Object.keys(current ?? {}).length;
  for (const s of spaces()) {
    if (kept[s.id] || s.name === "~") continue;
    const uses = (c) => Object.values(kept).filter((v) => v === c).length;
    kept[s.id] = PROJECT_COLORS.reduce((best, c) => (uses(c) < uses(best) ? c : best));
    changed = true;
  }
  if (changed) setShared("space.colors", kept);
  return kept;
}

function spaceColor(t, s) {
  if (s.name === "~") return t.dim;
  const c = spaceColors()[s.id] ?? PROJECT_COLORS[0];
  return c.startsWith("#") ? c : (MARK[c] ?? t[c] ?? t.accent);
}

function fuzzyScore(text, token) {
  const s = String(text ?? "").toLowerCase();
  const q = String(token ?? "").toLowerCase();
  if (!q) return 0;
  if (s === q) return 1000;
  const at = s.indexOf(q);
  if (at === 0) return 820 - Math.min(80, s.length - q.length);
  if (at > 0) {
    const boundary = /[\s/\-_.:]/.test(s[at - 1]) ? 160 : 0;
    return 560 + boundary - Math.min(120, at * 4) - Math.min(60, s.length - q.length);
  }
  let ti = 0, first = -1, score = 120, streak = 0;
  for (const ch of q) {
    const found = s.indexOf(ch, ti);
    if (found < 0) return null;
    if (first < 0) {
      first = found;
      score -= Math.min(80, first * 8);
    } else {
      const gap = found - ti;
      if (gap > 0) {
        streak = 0;
        score -= 18 + gap * 8;
      } else {
        streak++;
        score += 14 + streak * 5;
      }
    }
    ti = found + 1;
  }
  score -= Math.min(50, s.length - q.length) * 0.4;
  return score < 10 ? null : score;
}

function scoreFields(fields, query) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return 0;
  let total = 0;
  for (const token of tokens) {
    let best = null;
    for (const f of fields) {
      const s = fuzzyScore(f.text, token);
      if (s === null) continue;
      const v = s * (f.weight ?? 1);
      if (best === null || v > best) best = v;
    }
    if (best === null) return null;
    total += best;
  }
  return total;
}

function firstTerminalOfSpace(s) {
  const all = panes();
  const tabs = s?.tabs ?? [];
  const active = tabs.find((t) => t.active) ?? tabs[0];
  const inTab = (tabId) => all.filter((p) => p.tab === tabId);
  if (active) {
    const ps = inTab(active.id);
    const p = ps.find((x) => x.focused) ?? ps.find((x) => x.terminal) ?? ps[0];
    if (p?.terminal) return p.terminal;
  }
  const tabIds = new Set(tabs.map((t) => t.id));
  return all.find((p) => tabIds.has(p.tab) && p.terminal)?.terminal ?? null;
}

function terminalForDest(dest) {
  if (!dest) return null;
  if (dest.kind === "agent") return dest.agent?.address ?? null;
  if (dest.kind === "space") return firstTerminalOfSpace(dest.s);
  if (dest.kind === "tab") {
    const ps = panes().filter((p) => p.tab === dest.tab?.id);
    const p = ps.find((x) => x.focused) ?? ps.find((x) => x.terminal) ?? ps[0];
    return p?.terminal ?? null;
  }
  return null;
}

function cleanLines(lines) {
  const out = [];
  for (const raw of lines) {
    let line = String(raw ?? "").replace(/\r/g, "");
    line = line.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, "");
    out.push(line);
  }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  return out;
}

// Returns the visible tail as plain lines, or null when the terminal has no
// attached view (or the read fails) so the caller can fall back to `hc read`.
function terminalSnapshot(term) {
  try {
    const meta = terminalRows(term, 0, 1);
    if (!meta || typeof meta.total !== "number") return null;
    const count = SNAP_LINES;
    const start = Math.max(0, meta.total - count);
    const res = terminalRows(term, start, count);
    if (!res || !Array.isArray(res.rows)) return null;
    return cleanLines(res.rows.map((r) => (r.cells ?? []).map((c) => c.text ?? "").join("")));
  } catch {
    return null;
  }
}

function sameLines(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function panelSize() {
  try {
    const v = window.viewport_size();
    if (v && v.width > 0 && v.height > 0) {
      return {
        w: Math.max(760, Math.min(1600, Math.floor(v.width * 0.92))),
        h: Math.max(460, Math.min(1100, Math.floor(v.height * 0.86))),
      };
    }
  } catch { /* check mode / no window */ }
  return { w: 1120, h: 700 };
}

// Saves run one at a time in order, so two quick pin changes can never land
// out of order. Each save retries on a stale read from another writer.
let saveQueue = Promise.resolve();
function saveStoreText(text) {
  const task = saveQueue.then(async () => {
    const path = appHome() + "/" + STORE_FILE;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const old = await readTextFile(path);
        await writeTextFile(path, text, old ?? null);
        return true;
      } catch { /* stale read from a concurrent save: try again */ }
    }
    return false;
  });
  saveQueue = task.catch(() => {});
  return task;
}

function hint(t, key, what) {
  return h_flex().flex_none().gap(4).items_center()
    .child(div().text_color(t.accent).font_semibold().child(key))
    .child(div().text_color(t.dim).child(what));
}

export default class Jump extends View {
  init(_props, cx) {
    this.closed = false;
    this.leaving = false;
    this.query = "";
    /** @type {number | null} */
    this.at = null;
    this.selKey = null;
    this.preferTop = false;
    this.pendingSelectKey = null;
    this.reveal = true;
    this.note = "";
    this.viewMode = props()?.mode === "agents" ? "agents" : "spaces";
    if (typeof props()?.select === "string" && props().select) {
      this.selKey = props().select;
      this.preferTop = false;
    }
    this.pendingAgentPins = new Map();
    this.durBucket = Math.floor(Date.now() / 20000);
    this.machineRecords = new Map();
    this.machineRefreshAt = Date.now();
    this.pins = [];
    this.storeLoaded = false;
    this.recents = [];
    this.toggled = new Map();
    this.foldedSpaces = new Set();
    this.repos = new Map();
    this.repoReady = false;
    this.repoLoading = false;
    this.repoSeen = "";
    this.userHome = home();
    this.snapSeq = 0;
    this.snapBusy = false;
    this.snapFallbackAt = 0;
    this.snap = { key: null, term: null, loading: false, lines: [] };
    this.lastSelectedKey = null;
    this.scroll = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.handle.focus();
    // Bind Tab as an action: GPUI focus traversal otherwise consumes it before
    // on_key_down and blurs the prompt Input.
    if (!checking() && !tabBindingsBound) {
      cx.bind_keys([
        { keystroke: "tab", action: "better-picker.toggle-view", context: "BetterPicker" },
        { keystroke: "shift-tab", action: "better-picker.toggle-view", context: "BetterPicker" },
      ]);
      tabBindingsBound = true;
    }
    this.input = InputState.new({ placeholder: "Jump to space, worktree, tab or agent…" });
    this.suppressChange = false;
    this.input.on("change", (_e, cx) => {
      if (this.suppressChange) return;
      const val = this.input.value();
      if (val === this.query) return;
      const prev = this.query;
      // A single digit with an empty prompt is a quick pin slot (Spaces mode
      // only; in Agents mode digits type into the agent filter).
      if (this.viewMode !== "agents" && !prev && /^[1-9]$/.test(val)) {
        const pin = this.pins.find((p) => p.slot === Number(val));
        const dest = pin ? this.destMap().get(pin.key) : null;
        if (dest) {
          this.suppressChange = true;
          this.input.set_value("");
          this.suppressChange = false;
          this.query = "";
          this.jump(dest, cx);
          return;
        }
      }
      if (val === "") {
        this.selKey = null;
        this.preferTop = !prev;
      } else {
        this.selKey = null;
        this.preferTop = true;
      }
      this.query = val;
      this.pendingSelectKey = null;
      this.reveal = true;
      this.note = "";
      this.ensureSnapshot(this.selectedDest(this.model()), cx);
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => {
      const m = this.model();
      if (m.selected) this.activateRow(m.selected, cx);
    });
    this.renaming = null;
    this.renameBlurAt = 0;
    this.renameToggleAt = 0;
    this.renameInput = InputState.new({ placeholder: "New name…" });
    this.renameInput.on("submit", (_e, cx) => this.commitRename(cx));
    this.renameInput.on("blur", (_e, cx) => {
      if (this.renaming) {
        this.renaming = null;
        this.renameBlurAt = Date.now();
        cx.notify();
      }
    });
    this.input.focus();
    if (!checking()) {
      cx.timer.after(300, () => { if (!this.closed) this.input.focus(); });
      this.pollTask = cx.timer.every(SNAP_POLL_MS, (cx) => this.pollSnapshot(cx));
      cx.spawn(async (cx) => this.loadStore(cx));
      cx.spawn(async (cx) => this.loadMachines(cx));
      this.loadRepos(cx);
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.pollTask?.cancel();
    closeOverlay(props().overlay);
  }

  // ---- persistence and store (jump.json) ----
  async loadStore(cx) {
    try {
      const text = await readTextFile(appHome() + "/" + STORE_FILE);
      if (text) {
        const json = JSON.parse(text);
        const rawPins = Array.isArray(json.pins) ? json.pins : [];
        const seenSlots = new Set();
        const seenKeys = new Set();
        const pins = [];
        for (const p of rawPins) {
          if (!p || !Number.isInteger(p.slot) || p.slot < 1 || p.slot > MAX_PINS || typeof p.key !== "string") continue;
          if (seenSlots.has(p.slot) || seenKeys.has(p.key)) continue;
          seenSlots.add(p.slot);
          seenKeys.add(p.key);
          pins.push({
            slot: p.slot,
            key: p.key,
            kind: typeof p.kind === "string" ? p.kind : "",
            label: typeof p.label === "string" ? p.label : p.key,
          });
        }
        this.pins = pins.sort((a, b) => a.slot - b.slot);
        const recents = Array.isArray(json.recents) ? json.recents.filter((k) => typeof k === "string") : [];
        this.recents = [...new Set(recents)].slice(0, RECENT_HISTORY);
      }
    } catch { /* start with empty pins */ }
    this.storeLoaded = true;
    this.prunePins(cx);
    cx.notify();
  }

  async loadMachines(cx) {
    this.machineRefreshAt = Date.now();
    try {
      const r = await hc(["machine", "ls", "--json"]);
      if (r.code === 0) {
        const parsed = JSON.parse(r.stdout);
        const list = (parsed.machines ?? []).filter((m) => !m.temporary);
        this.machineRecords = new Map(list.map((m) => [m.name, m]));
      }
    } catch { /* no machines */ }
    cx.notify();
  }

  storeText() {
    return JSON.stringify({ pins: this.pins.map((p) => ({ ...p })), recents: [...this.recents] }, null, 2) + "\n";
  }

  persist(cx) {
    if (checking()) return;
    const task = saveStoreText(this.storeText());
    cx.spawn(async (cx) => {
      const ok = await task;
      if (!ok) {
        this.note = `Could not save ${STORE_FILE}`;
        cx.notify();
      }
    });
  }

  // ---- git repo/worktree grouping and machine/fold state ----
  repoSig() {
    const allPanes = panes();
    return spaces().map((s) => {
      const tabIds = new Set((s.tabs ?? []).map((t) => t.id));
      const live = allPanes.find((p) => tabIds.has(p.tab) && p.cwd)?.cwd ?? "";
      return `${s.id}:${s.folder}:${live}:${s.branch}`;
    }).join("|");
  }

  loadRepos(cx) {
    const ps = panes();
    const found = new Map();
    this.repoLoading = true;
    this.repoSeen = this.repoSig();
    cx.spawn(async (cx) => {
      await Promise.all(spaces().map(async (s) => {
        const tabIds = new Set((s.tabs ?? []).map((t) => t.id));
        const live = ps.find((p) => tabIds.has(p.tab) && p.cwd)?.cwd;
        const dir = String(live ?? s.folder ?? "").replace(/\\/g, "/");
        if (!dir) return;
        try {
          const r = await exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir", "--show-toplevel"], { cwd: dir, on: s.machine, timeout: 8_000 });
          if (r.code !== 0) return;
          const lines = r.stdout.trim().split("\n").filter(Boolean);
          const common = lines[0] ?? "";
          const top = lines[1] ?? "";
          if (!common || !top) return;
          const main = common.endsWith("/.git") ? common.slice(0, -5) : common;
          const parts = main.split("/");
          found.set(s.id, { main, name: parts.at(-1) === ".bare" ? parts.at(-2) : parts.at(-1), top, machine: s.machine ?? null });
        } catch { /* not a repo or remote unavailable */ }
      }));
      this.repos = found;
      this.repoReady = true;
      this.repoLoading = false;
      cx.notify();
    });
  }

  groups() {
    /** @type {Map<string, { key: string, name: string, mainId: string | null, spaces: any[] }>} */
    const buckets = new Map();
    const order = [];
    for (const s of spaces()) {
      const info = this.repoReady ? this.repos.get(s.id) : undefined;
      const key = info ? `${info.machine ?? ""}::${info.main}` : `lone:${s.id}`;
      if (!buckets.has(key)) {
        buckets.set(key, { key, name: info?.name ?? s.name, mainId: null, spaces: [] });
        order.push(key);
      }
      const b = buckets.get(key);
      b.spaces.push(s);
      if (info && info.top === info.main && !b.mainId) b.mainId = s.id;
    }
    return order.map((k) => {
      const b = buckets.get(k);
      const members = [...b.spaces].sort((x, y) => (x.id === b.mainId ? -1 : y.id === b.mainId ? 1 : 0));
      return { key: b.key, name: b.name, mainId: b.mainId, spaces: members };
    });
  }

  isExpanded(group) {
    if (this.toggled.has(group.key)) return this.toggled.get(group.key);
    return true;
  }

  isSpaceExpanded(s) {
    return !this.foldedSpaces.has(s.id);
  }

  machineStateInfo(machineKey) {
    if (!machineKey) return { connected: true, state: "connected", label: "" };
    const state = this.machineRecords.get(machineKey)?.state ?? "connected";
    return { connected: state === "connected", state, label: state === "connected" ? "" : state.replace(/_/g, " ") };
  }

  // Hosts a new space can be created on: this computer first, then every known
  // machine (union of `hc machine ls`, Herdr's machines() and open spaces, all
  // non-temporary), sorted by name. Includes hosts that have no open spaces yet.
  spaceHosts() {
    const names = new Set();
    for (const name of this.machineRecords.keys()) if (name) names.add(name);
    for (const m of machines()) if (m?.name) names.add(m.name);
    for (const s of spaces()) if (s.machine) names.add(s.machine);
    const ms = machines();
    const hosts = [{ machine: null, connected: true, stateLabel: "" }];
    for (const name of [...names].sort((a, b) => a.localeCompare(b))) {
      const info = this.machineStateInfo(name);
      const layout = ms.find((x) => x.name === name)?.layout;
      const connected = this.machineRecords.has(name) ? info.connected : layout !== "unavailable";
      hosts.push({
        machine: name,
        connected,
        stateLabel: connected ? "" : (info.label || (layout === "unavailable" ? "unreachable" : "")),
      });
    }
    return hosts;
  }

  spaceActions() {
    return this.spaceHosts().map((h) => {
      const m = h.machine;
      const label = m ? `New space on ${m}` : "New space";
      const fields = m
        ? [
            { text: label, weight: 1.8 },
            { text: `new space on ${m}`, weight: 1.8 },
            { text: `new ${m}`, weight: 1.4 },
            { text: `create space on ${m}`, weight: 1.4 },
            { text: m, weight: 0.9 },
            { text: "new space", weight: 1.0 },
            { text: "create add space host machine", weight: 0.8 },
          ]
        : [
            { text: "New space", weight: 1.8 },
            { text: "new space on this computer", weight: 1.6 },
            { text: "new space", weight: 1.4 },
            { text: "new local space", weight: 1.2 },
            { text: "create space here", weight: 1.2 },
            { text: "this computer local here", weight: 0.8 },
          ];
      return {
        key: `action:new-space:${m ?? "local"}`,
        type: "new-space",
        machine: m,
        label,
        sub: m ? h.stateLabel : "This computer",
        connected: h.connected,
        fields,
      };
    });
  }

  // ---- destination building and row computation ----
  destMap() {
    return new Map(this.destinations().dests.map((d) => [d.key, d]));
  }

  spacePlace(s, allPanes) {
    const tabIds = new Set((s.tabs ?? []).map((t) => t.id));
    const live = allPanes.find((p) => tabIds.has(p.tab) && p.cwd)?.cwd;
    return String(live ?? s.folder ?? "").replace(/\\/g, "/");
  }

  spaceLabel(s, grouped, folderPath) {
    if (!grouped) return s.name;
    const base = String(folderPath ?? "").split("/").filter(Boolean).at(-1);
    return s.named ? s.name : (s.branch || base || s.name);
  }

  destinations() {
    const allSpaces = spaces();
    const allPanes = panes();
    const allAgents = agents();
    const groups = this.groups();
    const dests = [];
    const dupNames = new Map();
    for (const s of allSpaces) dupNames.set(s.name, (dupNames.get(s.name) ?? 0) + 1);

    const spaceDestOf = (s, g) => {
      const grouped = g.spaces.length > 1;
      const folderPath = this.spacePlace(s, allPanes);
      const label = this.spaceLabel(s, grouped, folderPath);
      const branch = s.branch ?? null;
      const folder = tilde(folderPath, this.userHome);
      const parts = [];
      if (grouped && g.name && g.name.toLowerCase() !== label.toLowerCase()) parts.push(g.name);
      if (branch && branch.toLowerCase() !== label.toLowerCase()) parts.push(branch);
      if (s.machine) parts.push(s.machine);
      if ((dupNames.get(s.name) ?? 0) > 1) parts.push(folder);
      const sub = [...new Set(parts.filter(Boolean))].join(" · ");
      const crumb = grouped && g.name && g.name.toLowerCase() !== label.toLowerCase() ? `${g.name} › ${label}` : (grouped ? label : s.name);
      const fields = [
        { text: label, weight: 2.2 },
        { text: s.name, weight: 1.9 },
        { text: crumb, weight: 1.9 },
        { text: branch ?? "", weight: 1.5 },
        { text: grouped ? g.name : "", weight: 1.4 },
        { text: s.folder ?? "", weight: 1.0 },
        { text: folderPath, weight: 1.0 },
        { text: folder, weight: 1.0 },
        { text: s.machine ?? "", weight: 0.8 },
        { text: grouped ? "worktree space" : "space", weight: 0.7 },
        { text: grouped && s.id === g.mainId ? "main checkout" : "", weight: 0.7 },
      ];
      return {
        key: `space:${s.id}`,
        kind: "space",
        s, g, label, sub, crumb, folder, folderPath, branch, grouped,
        main: grouped && s.id === g.mainId,
        active: Boolean(s.active),
        status: s.status ?? null,
        fields,
      };
    };

    for (const g of groups) {
      const grouped = g.spaces.length > 1;
      for (const s of g.spaces) {
        const sd = spaceDestOf(s, g);
        dests.push(sd);
        const spaceCrumb = sd.crumb;
        for (const tab of s.tabs ?? []) {
          const mine = allPanes.filter((p) => p.tab === tab.id);
          const whoList = [...new Set(mine.map((p) => p.mod ?? p.program?.name ?? "shell"))];
          const who = whoList.join(" · ");
          const numeric = !tab.named && /^\d+$/.test(tab.name);
          const label = numeric ? (who ? `${tab.name} · ${who}` : `Tab ${tab.name}`) : tab.name;
          const parts = [spaceCrumb];
          if (!numeric && who) parts.push(who);
          const fields = [
            { text: label, weight: 2.2 },
            { text: tab.name, weight: 1.9 },
            { text: who, weight: 1.6 },
            { text: spaceCrumb, weight: 1.5 },
            { text: s.name, weight: 1.3 },
            { text: s.branch ?? "", weight: 1.1 },
            { text: s.folder ?? "", weight: 0.9 },
            { text: sd.folderPath, weight: 0.9 },
            { text: sd.folder, weight: 0.9 },
            { text: s.machine ?? "", weight: 0.8 },
            { text: "tab", weight: 0.7 },
          ];
          dests.push({
            key: `tab:${tab.id}`,
            kind: "tab",
            s, g, tab, label,
            sub: parts.join(" · "),
            crumb: `${spaceCrumb} › ${label}`,
            spaceCrumb,
            folder: sd.folder,
            who,
            active: Boolean(s.active && tab.active),
            status: tab.status ?? null,
            fields,
          });
        }
        for (const a of allAgents.filter((a) => a.space === s.id)) {
          const tab = (s.tabs ?? []).find((t) => t.id === a.tab);
          const numericTab = a.tab_name && /^\d+$/.test(a.tab_name) && !tab?.named;
          const tabTitle = numericTab ? "" : (a.tab_name ?? "");
          const title = cleanTitle(a.title);
          const prog = a.program?.name ?? a.app ?? "";
          const label = title || prog || "Agent";
          const loc = [spaceCrumb, ...(tabTitle ? [tabTitle] : [])].join(" › ");
          const subParts = [loc];
          if (prog && !label.toLowerCase().includes(prog.toLowerCase())) subParts.push(prog);
          const status = a.status ?? null;
          const fields = [
            { text: label, weight: 2.2 },
            { text: a.title ?? "", weight: 1.9 },
            { text: prog, weight: 1.7 },
            { text: a.app ?? "", weight: 1.4 },
            { text: tabTitle, weight: 1.4 },
            { text: a.tab_name ?? "", weight: 1.3 },
            { text: loc, weight: 1.4 },
            { text: s.name, weight: 1.3 },
            { text: s.branch ?? "", weight: 1.1 },
            { text: s.folder ?? "", weight: 0.9 },
            { text: sd.folderPath, weight: 0.9 },
            { text: sd.folder, weight: 0.9 },
            { text: s.machine ?? "", weight: 0.8 },
            { text: status ?? "", weight: 0.8 },
            { text: WORDS[status ?? ""] ?? "", weight: 0.8 },
            { text: "agent", weight: 0.7 },
          ];
          dests.push({
            key: `agent:${a.address}`,
            kind: "agent",
            s, g, tab, agent: a, label,
            sub: subParts.join(" · "),
            crumb: `${loc} › ${label}`,
            spaceCrumb,
            folder: sd.folder,
            active: Boolean(a.focused),
            status,
            fields,
          });
        }
      }
    }

    return { dests, groups };
  }

  resolvedPins(destMap) {
    const out = [];
    for (const p of this.pins) {
      const dest = destMap.get(p.key);
      if (!dest) continue;
      dest.pinSlot = p.slot;
      out.push({ slot: p.slot, dest });
    }
    return out.sort((a, b) => a.slot - b.slot);
  }

  liveDestKeys() {
    const keys = new Set();
    for (const s of spaces()) {
      keys.add(`space:${s.id}`);
      for (const tab of s.tabs ?? []) keys.add(`tab:${tab.id}`);
    }
    for (const a of agents()) keys.add(`agent:${a.address}`);
    return keys;
  }

  // Drop pins whose space, tab or agent was closed/deleted so they neither
  // linger in jump.json nor hold their slot. Pins on offline or still-loading
  // machines are kept: those destinations are only temporarily absent.
  prunePins(cx) {
    if (!this.storeLoaded || checking()) return;
    const keys = this.liveDestKeys();
    const ms = machines();
    const kept = [];
    let removed = 0;
    for (const p of this.pins) {
      if (keys.has(p.key)) {
        kept.push(p);
        continue;
      }
      const idPart = p.key.slice(p.key.indexOf(":") + 1);
      const slash = idPart.indexOf("/");
      const machine = slash > 0 ? idPart.slice(0, slash) : null;
      const m = ms.find((x) => (x.name ?? null) === machine);
      const ready = m ? m.layout === "ready" : machine === null;
      if (ready) removed++;
      else kept.push(p);
    }
    if (!removed) return;
    this.pins = kept;
    this.persist(cx);
    cx.notify();
  }

  computeRows() {
    const data = this.destinations();
    const destMap = new Map(data.dests.map((d) => [d.key, d]));
    const pins = this.resolvedPins(destMap);
    const pinKeys = new Set(pins.map((p) => p.dest.key));
    const query = this.query.trim();

    const destRow = (dest, extra = {}) => ({
      key: dest.key, rowType: "dest", dest, pinSlot: dest.pinSlot ?? null,
      depth: 0, ...extra,
    });
    const actionRow = (action) => ({ key: action.key, rowType: "action", action, label: action.label, depth: 0 });
    const header = (label, n) => ({ key: `header:${n}:${label}`, rowType: "header", label });

    if (this.viewMode === "agents") {
      const agentDests = data.dests.filter((d) => d.kind === "agent");
      if (query) {
        const scored = [];
        for (const d of agentDests) {
          const score = scoreFields(d.fields, query);
          if (score === null) continue;
          const rank = AGENT_RANK[d.status] ?? 1;
          scored.push({ row: destRow(d, { agentDash: true, pinSlot: null }), score, rank, label: d.label });
        }
        scored.sort((a, b) => b.score - a.score || b.rank - a.rank || byName(a.label, b.label));
        return {
          rows: scored.map((s) => s.row), destMap, data, query, mode: "agents",
          resultCount: scored.length, totalCount: agentDests.length, pinned: pins.length,
        };
      }
      const rows = [];
      let headerN = 0;
      for (const sec of AGENT_SECTIONS) {
        const list = agentDests.filter((d) => (AGENT_RANK[d.status] ?? 1) === sec.rank);
        list.sort((a, b) => {
          const ap = this.isAgentPinned(a.agent) ? 1 : 0;
          const bp = this.isAgentPinned(b.agent) ? 1 : 0;
          if (ap !== bp) return bp - ap;
          const seqDiff = (b.agent.seq ?? 0) - (a.agent.seq ?? 0);
          return seqDiff || byName(a.label, b.label);
        });
        if (!list.length) continue;
        rows.push(header(`${sec.title} · ${list.length}`, headerN++));
        for (const d of list) rows.push(destRow(d, { agentDash: true, pinSlot: null }));
      }
      return { rows, destMap, data, query, mode: "agents", pinned: pins.length };
    }

    if (!query) {
      const rows = [];
      let headerN = 0;
      if (pins.length) {
        rows.push(header("Pinned", headerN++));
        for (const p of pins) rows.push(destRow(p.dest, { key: `pin:${p.slot}:${p.dest.key}`, pinSlot: p.slot }));
      }
      const recents = [];
      const seen = new Set();
      for (const key of this.recents) {
        if (seen.has(key) || pinKeys.has(key)) continue;
        seen.add(key);
        const d = destMap.get(key);
        if (!d) continue;
        recents.push(d);
        if (recents.length >= MAX_RECENTS) break;
      }
      if (recents.length) {
        rows.push(header("Recent", headerN++));
        for (const d of recents) rows.push(destRow(d, { key: `recent:${d.key}` }));
      }

      const tabsBySpace = new Map();
      const agentsByTab = new Map();
      for (const d of data.dests) {
        if (d.kind === "tab") {
          const list = tabsBySpace.get(d.s.id);
          if (list) list.push(d); else tabsBySpace.set(d.s.id, [d]);
        } else if (d.kind === "agent") {
          const list = agentsByTab.get(d.agent.tab);
          if (list) list.push(d); else agentsByTab.set(d.agent.tab, [d]);
        }
      }

      const spaceRows = [];
      const addTabs = (s, tabDepth) => {
        const tabs = tabsBySpace.get(s.id) ?? [];
        for (const d of tabs) {
          spaceRows.push(destRow(d, { depth: tabDepth, pinSlot: null, sub: "", tree: true }));
          const ags = agentsByTab.get(d.tab.id) ?? [];
          for (const a of ags) {
            const prog = a.agent.program?.name ?? a.agent.app ?? "";
            const sub = prog && !a.label.toLowerCase().includes(prog.toLowerCase()) ? prog : "";
            spaceRows.push(destRow(a, { depth: tabDepth + 1, pinSlot: null, sub, tree: true }));
          }
        }
      };
      // Row keys are `space:<id>` (shared with flat search rows). Browse space
      // rows stay icon + label + role only; branch/folder/machine live in the
      // preview and in flat search breadcrumbs instead of trailing tree text.
      const addSpace = (s, depth) => {
        const d = destMap.get(`space:${s.id}`);
        if (!d) return;
        const hasKids = (tabsBySpace.get(s.id) ?? []).length > 0;
        const expanded = this.isSpaceExpanded(s);
        spaceRows.push(destRow(d, {
          depth, pinSlot: null, badge: d.grouped ? (d.main ? "main" : "worktree") : null, tree: true,
          hasKids, folded: hasKids && !expanded, sub: "",
        }));
        if (expanded) addTabs(s, depth + 1);
      };
      const addRepoGroup = (g, depth) => {
        const expanded = this.isExpanded(g);
        spaceRows.push({
          key: `repo:${g.key}`, rowType: "repo", g,
          label: g.name, count: g.spaces.length, expanded,
          active: g.spaces.some((s) => s.active),
          depth, tree: true,
        });
        if (expanded) for (const s of g.spaces) addSpace(s, depth + 1);
      };

      const hasRemote = data.groups.some((g) => g.spaces.some((s) => Boolean(s.machine)));
      if (!hasRemote) {
        for (const g of data.groups) {
          if (g.spaces.length > 1) addRepoGroup(g, 0);
          else addSpace(g.spaces[0], 0);
        }
      } else {
        const machineMap = new Map();
        for (const g of data.groups) {
          const mKey = g.spaces[0]?.machine ?? "";
          if (!machineMap.has(mKey)) machineMap.set(mKey, { mKey, groups: [] });
          machineMap.get(mKey).groups.push(g);
        }
        const mBuckets = [...machineMap.values()].sort((a, b) => {
          if (!a.mKey) return -1;
          if (!b.mKey) return 1;
          return a.mKey.localeCompare(b.mKey);
        });
        for (const b of mBuckets) {
          const info = this.machineStateInfo(b.mKey);
          const mCount = b.groups.reduce((n, g) => n + g.spaces.length, 0);
          spaceRows.push({
            key: `header:machine:${b.mKey || "local"}`, rowType: "header", machineHeader: true,
            machineKey: b.mKey, label: b.mKey || "This computer", count: mCount,
            connected: info.connected, stateLabel: info.label,
          });
          for (const g of b.groups) {
            if (g.spaces.length > 1) addRepoGroup(g, 1);
            else addSpace(g.spaces[0], 1);
          }
        }
      }
      if (spaceRows.length) {
        rows.push(header("Spaces", headerN++));
        for (const r of spaceRows) rows.push(r);
      }
      const actions = this.spaceActions();
      if (actions.length) {
        rows.push(header("Actions", headerN++));
        for (const a of actions) rows.push(actionRow(a));
      }
      return { rows, destMap, data, query, mode: this.viewMode, pinned: pins.length };
    }

    const scored = [];
    for (const d of data.dests) {
      let score = scoreFields(d.fields, query);
      if (score === null) continue;
      if (d.pinSlot) score += 260;
      if (this.recents.includes(d.key)) score += 40;
      if (d.active) score += 20;
      scored.push({ row: destRow(d), score, label: d.label, kind: d.kind });
    }
    const destCount = scored.length;
    // New space action rows only join Spaces search on an explicit create-intent
    // token (`new`, `create`, `add`, or `+…`) so plain space/host queries stay
    // pure destinations. The prompt count stays destination-only.
    const intent = query.toLowerCase().split(/\s+/).some((t) => t === "new" || t === "create" || t === "add" || t.startsWith("+"));
    if (intent) {
      for (const a of this.spaceActions()) {
        const score = scoreFields(a.fields, query);
        if (score === null) continue;
        scored.push({ row: actionRow(a), score, label: a.label });
      }
    }
    scored.sort((a, b) => b.score - a.score || byName(a.label, b.label));
    return {
      rows: scored.map((s) => s.row), destMap, data, query,
      resultCount: destCount, totalCount: data.dests.length,
      mode: this.viewMode, pinned: pins.length,
    };
  }

  // ---- selection model ----
  model() {
    const computed = this.computeRows();
    const selectable = computed.rows.filter((r) => r.rowType !== "header");
    let at = -1;
    if (this.pendingSelectKey) {
      at = selectable.findIndex((r) => r.key === this.pendingSelectKey);
      this.pendingSelectKey = null;
    }
    if (at < 0 && this.preferTop) {
      at = 0;
      this.preferTop = false;
    }
    if (at < 0 && this.selKey) at = selectable.findIndex((r) => r.key === this.selKey);
    if (at < 0) {
      const active = this.activeKey();
      at = active ? selectable.findIndex((r) => r.key === active) : -1;
      // If the active destination's repo is collapsed, fall back to the
      // active space row when it is still visible.
      if (at < 0) {
        const activeSpace = spaces().find((s) => s.active);
        if (activeSpace) at = selectable.findIndex((r) => r.key === `space:${activeSpace.id}`);
      }
    }
    if (at < 0) at = 0;
    if (!selectable.length) at = 0;
    else at = Math.max(0, Math.min(at, selectable.length - 1));
    this.at = at;
    const selected = selectable[at] ?? null;
    this.selKey = selected?.key ?? null;
    return { ...computed, selectable, at, selected };
  }

  activeKey() {
    const activeSpace = spaces().find((s) => s.active);
    if (!activeSpace) return null;
    const focused = agents().find((a) => a.focused);
    if (focused && focused.space === activeSpace.id) return `agent:${focused.address}`;
    const tab = (activeSpace.tabs ?? []).find((t) => t.active);
    if (tab) {
      const ags = agents().filter((a) => a.tab === tab.id);
      if (ags.length) {
        const focusedInTab = ags.find((a) => a.focused) ?? ags[0];
        return `agent:${focusedInTab.address}`;
      }
      return `tab:${tab.id}`;
    }
    return `space:${activeSpace.id}`;
  }

  selectedDest(m) {
    const row = m?.selected;
    return row?.rowType === "dest" ? row.dest : null;
  }

  // ---- navigation, activation, folding, pins, inline rename and close ----
  move(delta, cx) {
    const m = this.model();
    if (!m.selectable.length) return;
    const at = ((this.at ?? 0) + delta + m.selectable.length) % m.selectable.length;
    this.selKey = m.selectable[at]?.key ?? null;
    this.preferTop = false;
    this.reveal = true;
    this.note = "";
    this.ensureSnapshot(this.selectedDest(this.model()), cx);
    cx.notify();
  }

  activateRow(row, cx) {
    if (!row) return;
    if (row.rowType === "repo") {
      this.setGroupExpanded(row.g, !this.isExpanded(row.g), cx);
      return;
    }
    if (row.rowType === "action") {
      this.performAction(row.action, cx);
      return;
    }
    if (row.rowType === "dest") this.jump(row.dest, cx);
  }

  setGroupExpanded(g, expanded, cx) {
    this.toggled.set(g.key, expanded);
    this.pendingSelectKey = `repo:${g.key}`;
    this.reveal = true;
    this.note = "";
    this.input.focus();
    cx.notify();
  }

  handleTab(cx) {
    if (this.closed) return;
    if (this.renaming) this.commitRename(cx);
    else this.setViewMode(this.viewMode === "agents" ? "spaces" : "agents", cx);
    cx.stop_propagation();
  }

  setViewMode(mode, cx) {
    if (mode !== "spaces" && mode !== "agents") return;
    if (this.viewMode !== mode) {
      this.renaming = null;
      this.viewMode = mode;
      this.pendingSelectKey = null;
      this.selKey = null;
      this.at = 0;
      this.preferTop = mode === "agents";
      this.reveal = true;
      this.note = "";
    }
    this.ensureSnapshot(this.selectedDest(this.model()), cx);
    this.input.focus();
    cx.notify();
  }

  agentDuration(since) {
    if (!since) return "";
    const m = Math.floor(Math.max(0, Date.now() - since) / 60000);
    if (m < 1) return "<1m";
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
  }

  setSpaceExpanded(s, expanded, cx) {
    if (expanded) this.foldedSpaces.delete(s.id);
    else this.foldedSpaces.add(s.id);
    this.pendingSelectKey = `space:${s.id}`;
    this.reveal = true;
    this.note = "";
    this.input.focus();
    cx.notify();
  }

  toggleSpaceFold(s, cx) {
    this.setSpaceExpanded(s, !this.isSpaceExpanded(s), cx);
  }

  setSelectedExpanded(expanded, cx) {
    const m = this.model();
    const row = m.selected;
    if (!row) return;
    if (row.rowType === "repo") {
      if (this.isExpanded(row.g) !== expanded) this.setGroupExpanded(row.g, expanded, cx);
      return;
    }
    if (row.rowType === "dest" && row.dest.kind === "space" && row.tree) {
      if (this.isSpaceExpanded(row.dest.s) !== expanded) this.setSpaceExpanded(row.dest.s, expanded, cx);
    }
  }

  // New space on a host (`machine: ""` = this computer, or a machine name).
  // Close the picker first so Herdr's new space takes focus cleanly, and never
  // touch jump.json. Herdr's own toast reports offline/login failures.
  performAction(action, cx) {
    if (!action || action.type !== "new-space" || this.leaving || this.closed) return;
    this.leaving = true;
    cx?.stop_propagation?.();
    this.close();
    run("space.new", { machine: action.machine || "" });
  }

  jump(dest, cx) {
    if (!dest || this.leaving) return;
    this.leaving = true;
    this.recents = [dest.key, ...this.recents.filter((k) => k !== dest.key)].slice(0, RECENT_HISTORY);
    const text = this.storeText();
    cx.spawn(async (cx) => {
      await saveStoreText(text);
      this.close();
      if (dest.kind === "space") run("space.select", { id: dest.s.id });
      else if (dest.kind === "tab") run("tab.select", { id: dest.tab.id });
      else if (dest.kind === "agent") run("agent.focus", { terminal: dest.agent.address });
    });
  }

  isAgentPinned(a) {
    if (!a) return false;
    if (this.pendingAgentPins.has(a.address)) {
      const want = this.pendingAgentPins.get(a.address);
      if (Boolean(a.pinned) === want) this.pendingAgentPins.delete(a.address);
      else return want;
    }
    return Boolean(a.pinned);
  }

  togglePin(cx) {
    const m = this.model();
    const row = m.selected;
    if (this.viewMode === "agents") {
      if (!row || row.rowType !== "dest" || row.dest.kind !== "agent") {
        this.note = "Select an agent to pin";
        cx.notify();
        return;
      }
      const a = row.dest.agent;
      const want = !this.isAgentPinned(a);
      this.pendingAgentPins.set(a.address, want);
      run("terminal.pin", { terminal: a.address, pinned: want });
      this.pendingSelectKey = row.key;
      this.reveal = true;
      this.note = want ? "Agent pinned" : "Agent unpinned";
      this.input.focus();
      cx.notify();
      return;
    }
    if (!row || row.rowType !== "dest") {
      this.note = "Select a space, tab or agent to pin";
      cx.notify();
      return;
    }
    const dest = row.dest;
    const existing = this.pins.findIndex((p) => p.key === dest.key);
    if (existing >= 0) {
      this.pins.splice(existing, 1);
      this.note = "Unpinned";
    } else {
      const used = new Set(this.pins.map((p) => p.slot));
      let slot = 1;
      while (slot <= MAX_PINS && used.has(slot)) slot++;
      if (slot > MAX_PINS) {
        this.note = "All 9 pin slots are full — unpin one first";
        cx.notify();
        return;
      }
      this.pins.push({ slot, key: dest.key, kind: dest.kind, label: dest.label });
      this.pins.sort((a, b) => a.slot - b.slot);
      this.note = `Pinned · ${slot}`;
    }
    this.pendingSelectKey = dest.key;
    this.reveal = true;
    this.persist(cx);
    this.input.focus();
    cx.notify();
  }

  renameSelected(cx) {
    if (this.renaming) { this.cancelRename(cx); return; }
    const row = this.model().selected;
    const dest = row?.rowType === "dest" ? row.dest : null;
    if (!dest) {
      this.note = "Select a space, tab or agent to rename";
      cx.notify();
      return;
    }
    const kind = dest.kind === "space" ? "space" : "tab";
    const id = dest.kind === "space" ? dest.s.id : dest.kind === "tab" ? dest.tab.id : dest.agent.tab;
    const current = kind === "space" ? (dest.s.name ?? "") : (dest.tab.name ?? "");
    this.renaming = { key: row.key, kind, id, start: current };
    this.note = "";
    this.renameInput.focus();
    this.renameInput.set_value(current);
    this.renameInput.set_selected_range({ start: current.length, end: current.length });
    cx.notify();
  }

  refocusPrompt(cx) {
    cx.timer.after(16, (cx2) => {
      if (!this.closed && !this.renaming) { try { this.input.focus(); } catch { /* closed */ } }
    });
  }

  cancelRename(cx) {
    if (!this.renaming) return;
    this.renaming = null;
    this.note = "";
    cx.notify();
    this.refocusPrompt(cx);
  }

  commitRename(cx) {
    if (!this.renaming || this.closed) return;
    const { kind, id, key, start } = this.renaming;
    const value = String(this.renameInput.value() ?? "").trim();
    this.renaming = null;
    if (value !== start) {
      const cmd = kind === "space" ? "space.rename" : "tab.rename";
      run(cmd, { id, name: value });
      this.note = value ? `Renamed to ${value}` : "Reset to default name";
    }
    this.selKey = key;
    this.pendingSelectKey = null;
    cx.notify();
    this.refocusPrompt(cx);
  }

  closeSelectedTab(cx) {
    const m = this.model();
    const row = m.selected;
    if (!row || row.rowType !== "dest") return;
    const dest = row.dest;
    const tabId = dest.kind === "tab" ? dest.tab.id : dest.kind === "agent" ? dest.agent.tab : null;
    if (!tabId) {
      this.note = "Select a tab or agent to close its tab";
      cx.notify();
      return;
    }
    this.note = "Closed tab";
    run("tab.close", { id: tabId, confirmed: true });
    cx.stop_propagation();
    cx.timer.after(150, () => {
      if (!this.closed) {
        try { this.input.focus(); } catch { /* popup closed */ }
      }
    });
    cx.notify();
  }

  // ---- keyboard handling ----
  key(e, cx) {
    if (this.closed) return;
    const m = e.modifiers ?? {};
    const k = e.key;
    if (m.control && !m.alt && !m.platform && (k === "r" || k === "R")) {
      cx.stop_propagation();
      if (Date.now() - this.renameToggleAt > 150) {
        this.renameToggleAt = Date.now();
        if (this.renaming) this.cancelRename(cx); else this.renameSelected(cx);
      }
      return;
    }
    if (this.renaming) {
      if (k === "tab") { this.handleTab(cx); return; }
      else if (k === "escape") { cx.stop_propagation(); this.cancelRename(cx); }
      else if (k === "down" || k === "up") cx.stop_propagation();
      return;
    }
    if (m.control && !m.alt && !m.platform) {
      if (k === "p" || k === "P") { this.togglePin(cx); cx.stop_propagation(); return; }
      if (k === "d" || k === "D") { this.closeSelectedTab(cx); cx.stop_propagation(); return; }
    }
    if (k === "down") { this.move(1, cx); cx.stop_propagation(); return; }
    if (k === "up") { this.move(-1, cx); cx.stop_propagation(); return; }
    if (k === "tab" && !m.control && !m.alt && !m.platform) {
      this.handleTab(cx);
      return;
    }
    if (!this.query && this.viewMode !== "agents" && k === "left") { this.setSelectedExpanded(false, cx); cx.stop_propagation(); return; }
    if (!this.query && this.viewMode !== "agents" && k === "right") { this.setSelectedExpanded(true, cx); cx.stop_propagation(); return; }
    if (k === "escape") { cx.stop_propagation(); this.close(); return; }
  }

  // ---- live terminal snapshots ----
  ensureSnapshot(dest, cx) {
    const key = dest?.key ?? null;
    const term = dest ? terminalForDest(dest) : null;
    if (this.snap.key === key && this.snap.term === term) return;
    this.snapSeq++;
    const seq = this.snapSeq;
    this.snap = { key, term, loading: false, lines: [] };
    this.snapFallbackAt = 0;
    if (!term || checking()) return;
    const lines = terminalSnapshot(term);
    if (lines !== null) {
      this.snap = { key, term, loading: false, lines };
      return;
    }
    this.snap = { key, term, loading: true, lines: [] };
    if (!this.snapBusy) this.startFallbackSnapshot(key, term, seq, cx);
  }

  startFallbackSnapshot(key, term, seq, cx) {
    if (this.snapBusy || this.closed) return;
    this.snapBusy = true;
    this.snapFallbackAt = Date.now();
    cx.spawn(async (cx) => {
      let lines = [];
      try {
        const r = await hc(["read", term, "--lines", String(SNAP_LINES)]);
        if (r.code === 0) lines = cleanLines((r.stdout ?? "").split("\n"));
      } catch { /* no output */ }
      this.snapBusy = false;
      if (this.closed || this.snapSeq !== seq || this.snap.key !== key || this.snap.term !== term) return;
      const changed = !sameLines(this.snap.lines, lines);
      if (changed || this.snap.loading) {
        this.snap = { key, term, loading: false, lines };
        cx.notify();
      }
    });
  }

  pollSnapshot(cx) {
    if (this.closed || checking()) return;
    this.prunePins(cx);
    if (this.viewMode !== "agents" && Date.now() - this.machineRefreshAt > 10_000) {
      cx.spawn(async (cx2) => this.loadMachines(cx2));
    }
    const bucket = Math.floor(Date.now() / 20000);
    if (bucket !== this.durBucket) {
      this.durBucket = bucket;
      if (this.viewMode === "agents") cx.notify();
    }
    const snap = this.snap;
    const { key, term } = snap;
    if (!key || !term) return;
    const lines = terminalSnapshot(term);
    if (lines !== null) {
      // An attached view answered: invalidate any slower fallback read in flight.
      if (this.snapBusy) this.snapSeq++;
      const changed = !sameLines(snap.lines, lines);
      if (changed || snap.loading) {
        this.snap = { key, term, loading: false, lines };
        cx.notify();
      }
      return;
    }
    if (this.snapBusy || Date.now() - this.snapFallbackAt < SNAP_FALLBACK_MS) return;
    this.startFallbackSnapshot(key, term, this.snapSeq, cx);
  }

  // ---- rendering helpers ----

  statusGlyph(t, status) {
    if (status === "working") {
      return h_flex().w(14).flex_none().justify_center().text_color(t.working).child(div().frames(SPIN, 90).child(SPIN[0]));
    }
    const glyph = status === "idle" ? "○" : status ? "●" : "·";
    return h_flex().w(14).flex_none().justify_center().text_color(t[status ?? ""] ?? t.dim).child(glyph);
  }

  spaceDotEl(t, s) {
    return h_flex().w(18).h(18).flex_none().items_center().justify_center()
      .child(div().size(9).rounded_full().bg(spaceColor(t, s)));
  }

  rowShell(t, row, selected, onActivate) {
    const guides = [];
    if (row.tree) {
      const fg = /^#[0-9a-fA-F]{6}$/.test(t.foreground) ? t.foreground : "#ffffff";
      const guideBg = `${fg}24`;
      for (let k = 0; k < (row.depth || 0); k++) {
        guides.push(h_flex().w(10).h_full().flex_none().items_start().justify_center()
          .child(div().w(1).h_full().bg(guideBg)));
      }
    }
    return h_flex().id(`jump-${row.key}`).w_full().flex_none().h(ROW_H).px(10).gap(8).items_center()
      .children(guides)
      .rounded(6).border_l_2().border_color(selected ? t.accent : t.background)
      .cursor_pointer().text_size(12.5)
      .when(selected, (el) => el.bg(t.selected))
      .when(!selected, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => onActivate(row, cx));
  }

  destRowEl(t, row, selected, cx) {
    const d = row.dest;
    let lead;
    if (row.agentDash && d.kind === "agent") {
      lead = this.statusGlyph(t, d.status);
    } else if (row.pinSlot) {
      lead = h_flex().w(18).h(18).flex_none().rounded(5).bg(t.raised).border_1().border_color(selected ? t.accent : t.border)
        .items_center().justify_center().text_size(10.5).font_semibold().text_color(t.accent).child(String(row.pinSlot));
    } else if (d.kind === "space") {
      if (d.grouped && !d.main) {
        lead = h_flex().w(18).flex_none().justify_center()
          .child(svg("mods/workspace-chrome/branch.svg").size(14).flex_none().text_color(spaceColor(t, d.s)));
      } else {
        lead = this.spaceDotEl(t, d.s);
      }
    } else if (d.kind === "agent") {
      lead = this.statusGlyph(t, d.status);
    } else if (d.kind === "tab") {
      lead = h_flex().w(18).flex_none().justify_center().text_color(t.dim)
        .child(svg("mods/workspace-chrome/terminal.svg").size(13).flex_none());
    } else {
      lead = h_flex().w(18).flex_none().justify_center().text_color(t.dim).child("▭");
    }
    const trailStatus = d.kind === "space" || d.kind === "tab" ? d.status : null;
    const sub = row.sub !== undefined ? row.sub : d.sub;
    const badge = row.badge;
    const editing = Boolean(this.renaming && this.renaming.key === row.key);
    return this.rowShell(t, row, selected, (r, cx2) => {
      if (this.renaming || Date.now() - this.renameBlurAt < 150) return;
      this.activateRow(r, cx2);
    })
      .when(row.tree, (el) => el.child(
        h_flex().w(12).flex_none().justify_center().text_color(t.muted)
          .when(row.hasKids, (inner) => inner.cursor_pointer().hover((s) => s.text_color(t.foreground))
            .on_mouse_down("left", (_e, cx2) => cx2.stop_propagation())
            .on_click((_e, cx2) => { cx2.stop_propagation(); this.toggleSpaceFold(d.s, cx2); })
            .child(svg(`mods/workspace-chrome/chevron-${row.folded ? "right" : "down"}.svg`).size(10).flex_none()))
      ))
      .child(lead)
      .when(!row.tree, (el) => {
        const machine = d.s?.machine || null;
        const subText = machine ? String(sub ?? "").split(" · ").filter((part) => part !== machine).join(" · ") : sub;
        return el
          .when(editing, (x) => x.child(this.renameInputEl(t)))
          .when(!editing, (x) => x.child(h_flex().flex_1().min_w(0).items_center().gap(10)
            .child(div().flex_none().max_w("60%").truncate().text_size(13).text_color(t.foreground).when(d.active || selected, (y) => y.font_semibold()).child(d.label))
            .when(!!subText, (y) => y.child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(subText)))
            .when(!subText, (y) => y.child(div().flex_1()))
          ))
          .when(Boolean(machine), (x) => x.child(this.machineChip(t, machine)))
          .when(Boolean(row.agentDash), (x) => x
            .when(this.isAgentPinned(d.agent), (y) => y.child(
              h_flex().w(14).h(14).flex_none().items_center().justify_center()
                .child(svg("mods/workspace-chrome/pin.svg").size(11).flex_none().text_color(t.accent))
            ))
            .child(div().w(36).flex_none().text_right().text_size(11).text_color(t.dim).child(this.agentDuration(d.agent?.since)))
          );
      })
      .when(row.tree, (el) => el
        .when(editing, (x) => x.child(this.renameInputEl(t)))
        .when(!editing, (x) => x.child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.foreground).when(d.active || selected, (y) => y.font_semibold()).child(d.label)))
        .when(Boolean(badge), (x) => x.child(
          div().flex_none().text_size(11).font_semibold()
            .text_color(badge === "worktree" ? t.accent : t.dim)
            .child(badge)
        ))
        .when(!!sub, (x) => x.child(div().flex_none().max_w("36%").truncate().text_size(11).text_color(t.dim).child(sub)))
      )
      .when(d.active, (el) => el.child(div().w(5).h(5).flex_none().rounded(3).bg(t.accent)))
      .when(!!trailStatus, (el) => el.child(this.statusGlyph(t, trailStatus)));
  }

  renameInputEl(t) {
    return h_flex().flex_1().min_w(0).h(24).px(8).items_center().rounded(5)
      .bg(t.raised).border_1().border_color(t.accent)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => cx.stop_propagation())
      .child(Input.new(this.renameInput).flex_1().h_full().text_size(12.5).text_color(t.foreground));
  }

  machineChip(t, machine) {
    return h_flex().flex_none().px(6).py(1).rounded(4).bg(t.raised).items_center().gap(4)
      .child(svg("mods/workspace-chrome/server.svg").size(10).flex_none().text_color(t.accent))
      .child(div().flex_none().max_w(150).truncate().text_size(10).font_semibold().text_color(t.accent).child(machine));
  }

  machineHeaderEl(t, row, spaced) {
    const local = !row.machineKey;
    return h_flex().id(`jump-${row.key}`).w_full().flex_none().h(28).px(10).gap(7).items_center()
      .when(spaced, (el) => el.mt(8))
      .border_b_1().border_color(t.border)
      .child(svg(`mods/workspace-chrome/${local ? "monitor" : "server"}.svg`).size(13).flex_none().text_color(t.muted))
      .child(div().flex_none().text_size(11).font_semibold().text_color(t.muted).child(row.label))
      .when(!local, (el) => el.child(div().w(6).h(6).flex_none().rounded(3).bg(row.connected ? t.ansi2 : t.dim)))
      .when(!!row.stateLabel, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(row.stateLabel)))
      .child(div().flex_1().min_w(0))
      .child(div().flex_none().text_size(10.5).text_color(t.dim).child(`${row.count} space${row.count === 1 ? "" : "s"}`))
      .when(Boolean(row.connected), (el) => el.child(
        h_flex().id(`jump-machine-new-${row.machineKey || "local"}`).w(20).h(20).flex_none().rounded(4)
          .items_center().justify_center().cursor_pointer().text_color(t.muted)
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .tooltip(`New space on ${row.label}`)
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click((_e, cx) => this.performAction({ type: "new-space", machine: row.machineKey || null }, cx))
          .child(svg("mods/workspace-chrome/plus.svg").size(11).flex_none())
      ));
  }

  actionRowEl(t, row, selected) {
    const a = row.action;
    return this.rowShell(t, row, selected, (r, cx2) => {
      if (this.renaming || Date.now() - this.renameBlurAt < 150) return;
      this.activateRow(r, cx2);
    })
      .child(h_flex().w(18).flex_none().justify_center()
        .child(svg("mods/workspace-chrome/plus.svg").size(14).flex_none().text_color(selected ? t.accent : t.muted)))
      .child(h_flex().flex_1().min_w(0).items_center().gap(10)
        .child(div().flex_none().max_w("60%").truncate().text_size(13).text_color(t.foreground).when(selected, (y) => y.font_semibold()).child(a.label))
        .when(!!a.sub, (y) => y.child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(a.sub)))
        .when(!a.sub, (y) => y.child(div().flex_1()))
      )
      .when(Boolean(a.machine), (el) => el.child(this.machineChip(t, a.machine)));
  }

  repoRowEl(t, row, selected, cx) {
    return this.rowShell(t, row, selected, (r, cx2) => this.activateRow(r, cx2))
      .child(h_flex().w(14).flex_none().justify_center().text_color(t.muted)
        .child(svg(`mods/workspace-chrome/chevron-${row.expanded ? "down" : "right"}.svg`).size(11).flex_none()))
      .child(h_flex().w(18).flex_none().justify_center()
        .child(svg("mods/workspace-chrome/folder.svg").size(14).flex_none().text_color(t.dim)))
      .child(div().flex_1().min_w(0).truncate().font_semibold().text_color(t.foreground).child(row.label))
      .when(row.active, (el) => el.child(div().w(5).h(5).flex_none().rounded(3).bg(t.accent)))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(`repo · ${row.count} space${row.count === 1 ? "" : "s"}`));
  }

  viewSwitchEl(t, m) {
    const mode = m.mode ?? this.viewMode;
    const spaceCount = spaces().length;
    const agentList = agents();
    const needsYou = agentList.filter((a) => a.status === "blocked").length;
    const seg = (id, label, count, alert) => h_flex().id(`jump-view-${id}`).h(24).px(9).rounded(5).gap(5).items_center()
      .cursor_pointer().text_size(11)
      .when(mode === id, (el) => el.bg(t.selected).text_color(t.foreground).font_semibold())
      .when(mode !== id, (el) => el.text_color(t.muted).hover((s) => s.bg(t.hover)))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); this.setViewMode(id, cx); })
      .child(label)
      .child(div().text_size(10).text_color(mode === id ? t.muted : t.dim).child(String(count)))
      .when(Boolean(alert), (el) => el.child(div().w(6).h(6).rounded_full().bg(t.blocked)));
    return h_flex().flex_none().gap(2).p(2).rounded(7).border_1().border_color(t.border).items_center()
      .child(seg("spaces", "Spaces", spaceCount, false))
      .child(seg("agents", "Agents", agentList.length, needsYou > 0).tooltip(needsYou ? `${needsYou} agent${needsYou === 1 ? "" : "s"} need${needsYou === 1 ? "s" : ""} you` : "Show agents (Tab)"));
  }

  headerRowEl(t, row) {
    return v_flex().id(`jump-${row.key}`).w_full().flex_none().h(HEAD_H + 10).px(10).pb(7).justify_end()
      .text_size(10.5).font_semibold().text_color(t.dim)
      .child(row.label.toUpperCase());
  }

  metaRow(t, label, value) {
    if (!value) return null;
    return h_flex().flex_none().gap(8).items_start().text_size(11.5)
      .child(div().w(58).flex_none().text_color(t.dim).child(label))
      .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(value));
  }

  // ---- preview pane and root render ----
  previewPane(t, m, width) {
    const row = m.selected;
    const dest = row?.rowType === "dest" ? row.dest : null;
    const title = (s) => div().flex_none().truncate().text_size(14).font_semibold().text_color(t.foreground).child(s);
    const dim = (s, size = 11.5) => div().truncate().text_size(size).text_color(t.dim).child(s);
    const section = (name) => div().flex_none().pt(2).text_size(10.5).font_semibold().text_color(t.dim).child(name.toUpperCase());
    const listLine = (left, right, status) => h_flex().flex_none().gap(6).items_center().text_size(11.5)
      .when(!!status, (el) => el.child(this.statusGlyph(t, status)))
      .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(left))
      .when(!!right, (el) => el.child(div().flex_none().max_w("45%").truncate().text_size(10.5).text_color(t.dim).child(right)));
    const meta = (label, value) => this.metaRow(t, label, value);
    const statusLine = (...bits) => {
      const out = bits.filter(Boolean);
      return out.length ? dim(out.join(" · "), 11) : null;
    };

    const children = [];
    if (!row) {
      children.push(dim("Nothing selected"));
    } else if (row.rowType === "repo") {
      const g = row.g;
      children.push(section("Repository"));
      children.push(title(g.name));
      children.push(dim(`${g.spaces.length} space${g.spaces.length === 1 ? "" : "s"}`, 11));
      children.push(div().h(1).flex_none().bg(t.border).my(4));
      for (const s of g.spaces.slice(0, 10)) {
        const sd = m.destMap.get(`space:${s.id}`);
        if (!sd) continue;
        const role = sd.main ? "main" : "worktree";
        const detail = s.branch && s.branch.toLowerCase() !== sd.label.toLowerCase() ? `${role} · ${s.branch}` : role;
        children.push(listLine(sd.label, detail, s.status));
      }
      if (g.spaces.length > 10) children.push(dim(`+${g.spaces.length - 10} more`, 11));
      children.push(this.metaRow(t, "Machine", g.spaces[0]?.machine || "This computer"));
    } else if (row.rowType === "action") {
      const a = row.action;
      const mName = a.machine || null;
      const f = focused();
      const fSpace = f?.space ? spaces().find((s) => s.id === f.space) : spaces().find((s) => s.active);
      const sameMachine = (fSpace?.machine ?? null) === mName;
      const rawFolder = sameMachine ? (f?.cwd || fSpace?.folder || "") : "";
      const folderValue = mName
        ? (rawFolder || "~")
        : tilde(rawFolder || this.userHome || "~", this.userHome || "");
      children.push(section("New space"));
      children.push(title(a.label));
      children.push(dim(a.machine ? `Creates a space on ${a.machine}` : "Creates a space on this computer", 11));
      children.push(div().h(1).flex_none().bg(t.border).my(4));
      for (const r of [
        meta("Machine", mName || "This computer"),
        meta("Folder", folderValue),
      ]) if (r) children.push(r);
      children.push(dim("Opens with the default shell in a new tab.", 11));
      children.push(dim("Same-machine folder, else machine home.", 11));
    } else if (dest) {
      if (dest.kind === "space") {
        const s = dest.s;
        children.push(section(dest.grouped ? (dest.main ? "Main checkout space" : "Worktree space") : "Space"));
        children.push(title(dest.crumb));
        const sub = statusLine(dest.status ? (WORDS[dest.status] ?? dest.status) : "", dest.active ? "active" : "");
        if (sub) children.push(sub);
        children.push(div().h(1).flex_none().bg(t.border).my(4));
        const sameLabel = (v) => String(v ?? "").toLowerCase() === dest.label.toLowerCase();
        for (const r of [
          meta("Folder", dest.folder),
          meta("Branch", sameLabel(dest.branch) ? "" : dest.branch),
          meta("Space", dest.grouped && !sameLabel(s.name) ? s.name : ""),
          meta("Machine", s.machine || "This computer"),
        ]) if (r) children.push(r);
        const tabs = s.tabs ?? [];
        if (tabs.length) {
          children.push(section("Tabs"));
          for (const tab of tabs.slice(0, 8)) {
            const ps = panes().filter((p) => p.tab === tab.id);
            const who = [...new Set(ps.map((p) => p.mod ?? p.program?.name ?? "shell"))].join(" · ");
            const numeric = !tab.named && /^\d+$/.test(tab.name);
            children.push(listLine(numeric && who ? who : tab.name, numeric && who ? "" : who, tab.status ?? null));
          }
          if (tabs.length > 8) children.push(dim(`+${tabs.length - 8} more tabs`, 11));
        }
        const ags = agents().filter((a) => a.space === s.id);
        if (ags.length) {
          children.push(section("Agents"));
          for (const a of ags.slice(0, 8)) {
            const label = cleanTitle(a.title) || a.program?.name || a.app || "Agent";
            children.push(listLine(label, a.program?.name && a.program.name !== label ? a.program.name : "", a.status));
          }
          if (ags.length > 8) children.push(dim(`+${ags.length - 8} more agents`, 11));
        }
      } else if (dest.kind === "tab") {
        const tab = dest.tab;
        children.push(section("Tab"));
        children.push(title(dest.crumb));
        const sub = statusLine(dest.status ? (WORDS[dest.status] ?? dest.status) : "", dest.active ? "active" : "");
        if (sub) children.push(sub);
        children.push(div().h(1).flex_none().bg(t.border).my(4));
        const ps = panes().filter((p) => p.tab === tab.id);
        for (const r of [
          meta("Space", dest.spaceCrumb),
          meta("Folder", dest.folder),
          meta("Branch", dest.s.branch ?? ""),
          meta("Machine", dest.s.machine || "This computer"),
          meta("Panes", ps.map((p) => p.name || p.program?.name || p.mod || "shell").join(" · ")),
        ]) if (r) children.push(r);
      } else if (dest.kind === "agent") {
        const a = dest.agent;
        children.push(section("Agent"));
        children.push(title(dest.label));
        const dur = this.agentDuration(a.since);
        const sub = statusLine(WORDS[a.status ?? ""] ?? a.status ?? "", dur ? `${dur} in state` : "", dest.active ? "active" : "");
        if (sub) children.push(sub);
        children.push(div().h(1).flex_none().bg(t.border).my(4));
        for (const r of [
          meta("Space", dest.spaceCrumb),
          meta("Machine", dest.s.machine || "This computer"),
          meta("Program", a.program?.name ?? a.app ?? ""),
          meta("Tab", a.tab_name ?? ""),
          meta("Terminal", a.address),
        ]) if (r) children.push(r);
      }

      const snap = this.snap;
      children.push(div().h(1).flex_none().bg(t.border).my(4));
      if (snap.key === dest.key && snap.loading) {
        children.push(dim("Loading output…"));
      } else if (snap.key === dest.key && snap.lines.length) {
        const lines = snap.lines.slice(-SNAP_LINES);
        children.push(v_flex().flex_1().min_h(0).overflow_hidden().gap(0).justify_end()
          .font_family(settings().font_family ?? "JetBrains Mono").text_size(10.5)
          .children(lines.map((line) => div().flex_none().truncate().whitespace_nowrap().text_color(t.muted).child(line || " "))));
      } else {
        children.push(dim("No terminal output", 11));
      }
    }

    return v_flex().w(width).flex_none().h_full().min_h(0).bg(t.background).border_l_1().border_color(t.border)
      .px(14).py(12).gap(4).overflow_hidden().children(children);
  }

  render(cx) {
    if (this.repoReady && !this.repoLoading && this.repoSig() !== this.repoSeen) this.loadRepos(cx);
    const t = theme();
    const m = this.model();
    const dest = this.selectedDest(m);
    const selectedKey = m.selected?.key ?? null;
    if (selectedKey !== this.lastSelectedKey) {
      this.lastSelectedKey = selectedKey;
      this.reveal = true;
    }
    this.ensureSnapshot(dest, cx);

    const kids = [];
    let selectedKid = -1;
    m.rows.forEach((row, i) => {
      const sel = m.selected && row.key === m.selected.key && row.rowType !== "header";
      if (sel) selectedKid = kids.length;
      if (row.rowType === "header") kids.push(row.machineHeader ? this.machineHeaderEl(t, row, i > 0 && m.rows[i - 1].rowType !== "header") : this.headerRowEl(t, row));
      else if (row.rowType === "repo") kids.push(this.repoRowEl(t, row, sel, cx));
      else if (row.rowType === "action") kids.push(this.actionRowEl(t, row, sel));
      else kids.push(this.destRowEl(t, row, sel, cx));
    });

    if (this.reveal && selectedKid >= 0) {
      this.scroll.scroll_to_item(selectedKid);
      this.reveal = false;
    }

    const size = panelSize();
    const previewW = Math.min(700, Math.max(320, Math.floor(size.w * 0.42)));
    const listArea = v_flex().flex_1().min_w(0).min_h(0).relative()
      .when(m.rows.length === 0, (el) => el.child(
        v_flex().size_full().items_center().justify_center().text_size(12).text_color(t.dim).child("No matches")
      ))
      .when(m.rows.length > 0, (el) => el.child(
        v_flex().id("jump-list").size_full().min_h(0).overflow_y_scrollbar().track_scroll(this.scroll).gap(0).children(kids)
      ));

    const inAgents = m.mode === "agents";

    const footer = this.renaming
      ? h_flex().flex_none().h(FOOT_H).px(12).gap(12).items_center().bg(t.background).border_t_1().border_color(t.border).text_size(11)
        .child(hint(t, "↵", "save"))
        .child(hint(t, "^r", "cancel"))
        .child(div().flex_none().text_size(11).text_color(t.muted).child(this.renaming.kind === "space" ? "Renaming space" : "Renaming tab"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(10.5).text_color(t.dim).child("Tab saves · Empty resets · Esc closes picker"))
      : this.note
      ? h_flex().flex_none().h(FOOT_H).px(12).gap(8).items_center().bg(t.background).border_t_1().border_color(t.border).text_size(11).text_color(t.accent).child(this.note)
      : h_flex().flex_none().h(FOOT_H).px(12).gap(12).items_center().bg(t.background).border_t_1().border_color(t.border).text_size(11)
        .child(hint(t, "↑↓", "move"))
        .child(hint(t, "↵", inAgents ? "focus" : (m.selected?.rowType === "action" ? "create" : "jump")))
        .child(hint(t, "⇥", inAgents ? "spaces" : "agents"))
        .when(!inAgents && !m.query, (el) => el.child(hint(t, "←→", "fold")))
        .child(hint(t, "^r", inAgents ? "rename tab" : "rename"))
        .child(hint(t, "^p", "pin"))
        .when(!inAgents && !m.query && m.pinned > 0, (el) => el.child(hint(t, "1–9", "pinned")))
        .child(hint(t, "^d", "close tab"))
        .child(hint(t, "esc", "close"));

    const leftPane = v_flex().flex_1().min_w(0).min_h(0).h_full()
      .child(listArea)
      .child(footer);

    const panel = v_flex().id("jump").key_context("BetterPicker").track_focus(this.handle)
      .on_action("better-picker.toggle-view", (_e, cx) => this.handleTab(cx))
      .on_key_down((e, cx) => this.key(e, cx))
      .w(size.w).h(size.h).min_h(0).rounded(12).overflow_hidden().shadow_2xl()
      .bg(t.background).border_1().border_color(t.border).text_size(13)
      .child(
        h_flex().flex_none().h(PROMPT_H).px(14).gap(10).items_center().border_b_1().border_color(t.border)
          .child(svg("mods/workspace-chrome/search.svg").size(16).flex_none().text_color(t.muted))
          .child(Input.new(this.input).flex_1().min_w(0).h_full().text_size(14).text_color(t.foreground))
          .when(!!m.query, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(`${m.resultCount ?? 0} / ${m.totalCount ?? 0}`)))
          .child(this.viewSwitchEl(t, m))
      )
      .child(
        h_flex().flex_1().min_h(0).items_start()
          .child(leftPane)
          .child(this.previewPane(t, m, previewW))
      );

    return h_flex().size_full().justify_center().items_start().child(panel);
  }
}
