#!/usr/bin/env node
// Offline checks for the invariants in CLAUDE.md. No dependencies, no network.
// Run from anywhere: `node scripts/check.mjs`. Exits 1 and lists every failure.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// The endpoint is a published API surface (CLAUDE.md). Changing it breaks every installed user, so
// it moves only with a version bump and a transition period — edit this constant deliberately.
const ENDPOINT = "https://anthropic.cicada.guide/mcp";
const SERVER_KEY = "guide-public";
const PLUGIN_NAME = "cicada-guide";
// The shipped plugin lives in plugin/, which holds nothing else: the directory reviews that folder,
// and the marketplace at the repo root points at it. Every path a user's session sees is under it.
const PLUGIN_DIR = "plugin";

const failures = [];
const fail = (file, line, message) =>
  failures.push(`${relative(ROOT, join(ROOT, file))}${line ? `:${line}` : ""}: ${message}`);

const toPosix = (p) => p.replaceAll("\\", "/");
const read = (file) => readFileSync(join(ROOT, file), "utf8");
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const flat = (text) => text.replace(/\s+/g, " ");

function walk(dir, predicate) {
  const out = [];
  for (const entry of readdirSync(join(ROOT, dir))) {
    const path = toPosix(join(dir, entry));
    if (statSync(join(ROOT, path)).isDirectory()) {
      // evals/results/ holds gitignored local run artifacts (HTML/txt/log).
      if (path === "evals/results" || path.endsWith("/evals/results")) continue;
      out.push(...walk(path, predicate));
    } else if (predicate(path)) {
      out.push(path);
    }
  }
  return out;
}

function readJson(file) {
  try {
    return JSON.parse(read(file));
  } catch (error) {
    fail(file, 0, `does not parse as JSON: ${error.message}`);
    return null;
  }
}

// Every directory under skills/ is a skill and must carry a SKILL.md; a stray file there is not one.
const skillDirs = readdirSync(join(ROOT, PLUGIN_DIR, "skills")).filter((d) => statSync(join(ROOT, PLUGIN_DIR, "skills", d)).isDirectory());
const skillFiles = skillDirs.map((d) => `${PLUGIN_DIR}/skills/${d}/SKILL.md`).filter((file) => {
  if (existsSync(join(ROOT, file))) return true;
  fail(file, 0, "skill directory has no SKILL.md");
  return false;
});
const agentFiles = walk(`${PLUGIN_DIR}/agents`, (p) => p.endsWith(".md"));
const entryPoints = [...skillFiles, ...agentFiles];
const docFiles = [...walk(`${PLUGIN_DIR}/skills`, (p) => p.endsWith(".md")), ...agentFiles, "README.md"];
// Human-facing project docs, plus the maintainer harness under .claude/ (never shipped, and not an
// entry point). They link with ../ legitimately and never load into a user's session, so they skip
// the runtime-path rules on docFiles but still get the link, count, number and critique checks.
const projectDocs = [
  ...["CONTRIBUTING.md", "CHANGELOG.md", "SECURITY.md"].filter((f) => existsSync(join(ROOT, f))),
  ...["docs", ".claude/skills", ".claude/agents"]
    .filter((d) => existsSync(join(ROOT, d)))
    .flatMap((d) => walk(d, (p) => p.endsWith(".md") && !p.endsWith(".local.md"))),
];
const allMarkdown = [
  ...docFiles,
  ...projectDocs,
  ...[".claude/CLAUDE.md", "PUBLISHING.md", "cicada-guide.local.md.example"].filter((f) => existsSync(join(ROOT, f))),
];

// ── Manifests ────────────────────────────────────────────────────────────────────────────────────

const claude = readJson(`${PLUGIN_DIR}/.claude-plugin/plugin.json`);
const marketplace = readJson(".claude-plugin/marketplace.json");
const mcp = readJson(`${PLUGIN_DIR}/.mcp.json`);

if (claude && marketplace) {
  const versions = {
    "plugin/.claude-plugin/plugin.json version": claude.version,
    ".claude-plugin/marketplace.json metadata.version": marketplace.metadata?.version,
    ".claude-plugin/marketplace.json plugins[0].version": marketplace.plugins?.[0]?.version,
  };
  for (const [field, value] of Object.entries(versions)) {
    if (typeof value !== "string" || !/^\d+\.\d+\.\d+/.test(value)) {
      fail(field.split(" ")[0], 0, `${field} is missing or not a version: ${JSON.stringify(value)}`);
    }
  }
  if (new Set(Object.values(versions)).size !== 1) {
    fail(".claude-plugin/marketplace.json", 0, `the three version fields disagree: ${JSON.stringify(versions)}`);
  }
  for (const [file, name] of [
    ["plugin/.claude-plugin/plugin.json", claude.name],
    [".claude-plugin/marketplace.json", marketplace.plugins?.[0]?.name],
  ]) {
    if (name !== PLUGIN_NAME) fail(file, 0, `plugin name is ${JSON.stringify(name)}, expected "${PLUGIN_NAME}"`);
  }
  if (marketplace.plugins?.[0]?.source !== `./${PLUGIN_DIR}`) {
    fail(".claude-plugin/marketplace.json", 0, `plugins[0].source must be "./${PLUGIN_DIR}" — the plugin is that folder`);
  }
}

if (mcp) {
  const servers = Object.keys(mcp.mcpServers ?? {});
  if (servers.length !== 1 || servers[0] !== SERVER_KEY) {
    fail(`${PLUGIN_DIR}/.mcp.json`, 0, `expected exactly one server, "${SERVER_KEY}"; found ${JSON.stringify(servers)}`);
  }
  const url = mcp.mcpServers?.[SERVER_KEY]?.url;
  if (url !== ENDPOINT) {
    fail(`${PLUGIN_DIR}/.mcp.json`, 0, `endpoint is ${url}; the pinned endpoint is ${ENDPOINT} (see CLAUDE.md before changing it)`);
  }
}

// ── Shipped folder ───────────────────────────────────────────────────────────────────────────────

// The plugin directory reviews plugin/ as submitted and refuses, from an organization that is not
// Verified, any file there that is not Markdown, JSON or the icon: scripts, package manifests, a
// CLAUDE.md, a .claude folder. Maintainer files stay at the repo root, outside the folder. The
// directory takes README.md and LICENSE from the repo root, so neither is copied in.
const ICON = "assets/logo.svg";
if (claude && claude.icon !== `./${ICON}`) {
  fail(`${PLUGIN_DIR}/.claude-plugin/plugin.json`, 0, `icon is ${JSON.stringify(claude.icon)}, expected "./${ICON}"`);
}
for (const file of walk(PLUGIN_DIR, () => true)) {
  const inner = file.slice(PLUGIN_DIR.length + 1);
  const base = inner.split("/").pop();
  if (inner === ICON) continue;
  if (!/\.(md|json)$/.test(base)) fail(file, 0, "the plugin folder ships only Markdown, JSON and the icon; move this file to the repo root");
  if (/^(claude|claude\.local|agents)\.md$/i.test(base)) fail(file, 0, "the directory refuses a CLAUDE.md or AGENTS.md in a plugin; put guidance in skills/");
  if (/(^|\/)(\.claude|node_modules)\//.test(inner)) fail(file, 0, "the directory refuses a .claude or node_modules folder in a plugin");
  if (inner.startsWith(".claude-plugin/") && inner !== ".claude-plugin/plugin.json") fail(file, 0, "only plugin.json belongs in the plugin's .claude-plugin folder");
  if (read(file).startsWith("#!")) fail(file, 1, "the directory refuses a file that starts with #!");
}
// The icon must be a plain SVG: no style, script, event handler, foreignObject, animation or
// reference outside the file, or the directory reports it unusable.
{
  const svg = read(`${PLUGIN_DIR}/${ICON}`);
  const banned = /<!DOCTYPE|<style|style=|<script|\son\w+=|<foreignObject|<animate|<set\b|(?:xlink:)?href="(?!#)|url\((?!#)/i;
  const m = svg.match(banned);
  if (m) fail(`${PLUGIN_DIR}/${ICON}`, lineOf(svg, m.index), `"${m[0]}" makes the icon unusable to the directory; keep it a plain SVG`);
}

// The checks reference quotes the live-tools User-Agent, so the two change together.
{
  const ua = read("scripts/check-live-tools.mjs").match(/"User-Agent":\s*"([^"]+)"/)?.[1];
  if (!ua) fail("scripts/check-live-tools.mjs", 0, 'no "User-Agent" header found');
  else if (!flat(read("docs/reference-checks.md")).includes(ua)) {
    fail("docs/reference-checks.md", 0, `does not quote the live-tools User-Agent "${ua}"`);
  }
}

// ── Frontmatter ──────────────────────────────────────────────────────────────────────────────────

for (const file of entryPoints) {
  const text = read(file);
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    fail(file, 1, "missing YAML frontmatter");
    continue;
  }
  const fields = {};
  let lastKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z-]+):\s*(.*)$/);
    if (kv) [lastKey, fields[kv[1]]] = [kv[1], kv[2]];
    else if (lastKey === "description" && line.trim()) fields.descriptionWraps = true;
  }
  // An unquoted value is a YAML plain scalar: ": " inside it makes the frontmatter invalid and
  // " #" cuts it short. Claude Code then drops the skill from the model's list with no error,
  // though its slash command still works.
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== "string" || /^["']/.test(value)) continue;
    if (/:\s|\s#/.test(value)) fail(file, 0, `frontmatter ${key} has an unquoted ": " or " #", which is not valid YAML`);
  }
  const expected = file.startsWith(`${PLUGIN_DIR}/skills/`) ? file.split("/")[2] : file.split("/").pop().replace(/\.md$/, "");
  if (fields.name !== expected) fail(file, 2, `frontmatter name is "${fields.name}", expected "${expected}"`);
  if (!fields.description) fail(file, 3, "frontmatter description is missing or empty");
  if (fields.descriptionWraps) fail(file, 3, "frontmatter description must stay on one line");
  // The plugin directory accepts, from an organization that is not Verified, an `allowed-tools`
  // list of plain Read, Grep, Glob and LS only. No skill needs those, so no skill pre-approves
  // anything: each tool call follows the user's own permission settings.
  if (fields["allowed-tools"] !== undefined) {
    fail(file, 0, "allowed-tools pre-approves tools, which the plugin directory refuses from this publisher; remove the key");
  }
  // Agents read outside text autonomously, so they get the server's tools and Read, nothing that
  // runs commands or writes files. Omitting `tools:` would inherit every tool the session has.
  if (file.startsWith(`${PLUGIN_DIR}/agents/`)) {
    const allowed = (entry) => entry === "Read" || entry === `mcp__plugin_${PLUGIN_NAME}_${SERVER_KEY}__*`;
    const tools = (fields.tools ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    if (!tools.length) fail(file, 0, "agent frontmatter needs a `tools:` allowlist; without one it inherits every tool");
    for (const tool of tools.filter((t) => !allowed(t))) {
      fail(file, 0, `agent tool ${tool} is outside the allowlist (Read and the ${SERVER_KEY} server's tools)`);
    }
  }
}

// ── Links ────────────────────────────────────────────────────────────────────────────────────────

for (const file of docFiles) {
  const text = read(file);
  const withinAlwaysOnSkill = file.startsWith(`${PLUGIN_DIR}/skills/get-legislation/`);
  if (!withinAlwaysOnSkill) {
    for (const m of text.matchAll(/\.\.\//g)) {
      fail(file, lineOf(text, m.index), "relative ../ path — use ${CLAUDE_PLUGIN_ROOT}/...; a subagent runs in the user's project");
    }
  }
  for (const m of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^\s`)'"]+)/g)) {
    if (!existsSync(join(ROOT, PLUGIN_DIR, m[1]))) fail(file, lineOf(text, m.index), `\${CLAUDE_PLUGIN_ROOT}/${m[1]} does not exist`);
  }
}

// A released CHANGELOG.md entry records the repo as it was then, so it may link a file since
// removed. Only the Unreleased section, and everything above it, is checked there.
const releasedEntries = (text) => {
  const m = /^## \[(?!Unreleased\])/m.exec(text);
  return m ? m.index : text.length;
};

for (const file of allMarkdown) {
  const text = read(file);
  const end = file === "CHANGELOG.md" ? releasedEntries(text) : text.length;
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (m.index >= end) break;
    const target = m[1].split("#")[0];
    if (!target || /^[a-z]+:/i.test(target)) continue;
    if (!existsSync(join(ROOT, dirname(file), target))) fail(file, lineOf(text, m.index), `link target ${m[1]} does not exist`);
  }
}

// ── Tool names and prose ─────────────────────────────────────────────────────────────────────────

// CLAUDE.md and PUBLISHING.md quote the broken form on purpose, so only runtime files are checked.
for (const file of docFiles) {
  const text = read(file);
  for (const m of text.matchAll(/mcp__plugin_cicada-guide_([\w-]*)/g)) {
    if (!m[1].startsWith(`${SERVER_KEY}__`)) {
      fail(file, lineOf(text, m.index), `tool name ${m[0]} lacks the mandatory "${SERVER_KEY}" server segment`);
    }
  }
}

for (const file of [...docFiles, ...projectDocs]) {
  const text = read(file);
  for (const m of text.matchAll(/\b\d+ (?:MCP )?tools\b/g)) {
    fail(file, lineOf(text, m.index), `tool count "${m[0]}" in prose goes stale; describe the tools instead`);
  }
}

// The repo is public and does not critique the dataset's quality (CLAUDE.md, Product constraints).
const CRITIQUE = /duplicat|unreliab|coverage gap|coverage varies|stored without (?:its|their) bill|may be missing|missing roll call/gi;
for (const file of [...docFiles, ...projectDocs]) {
  const text = read(file);
  for (const m of text.matchAll(CRITIQUE)) {
    fail(file, lineOf(text, m.index), `"${m[0]}" critiques the dataset's quality; describe what the tools return instead`);
  }
}

// Bills are described from their title and their text. The server never reads bills.synopsis, so
// no guidance or doc may send Claude to one. CHANGELOG.md keeps the history of when it did.
const SYNOPSIS = /\bsynops[ie]s\b/gi;
for (const file of [...docFiles, ...projectDocs].filter((f) => f !== "CHANGELOG.md")) {
  const text = read(file);
  for (const m of text.matchAll(SYNOPSIS)) {
    fail(file, lineOf(text, m.index), `"${m[0]}": bills are described from their title and text, and no tool returns one`);
  }
}

// show_official and show_person_record return a seat's chamber and district; the old claim that
// no tool does would stop Claude from reporting them.
const NO_SEAT = /no tool returns[^.]{0,40}\b(?:chamber|district)/gi;
for (const file of docFiles) {
  const text = read(file).replace(/\s+/g, " ");
  for (const m of text.matchAll(NO_SEAT)) {
    fail(file, 0, `"${m[0]}": show_official and show_person_record return chamber and district`);
  }
}

// Anthropic's directory scanner flags `pass` immediately before `show` (for example
// `pass \`show_bill\``) as a false-positive `pass show` credential pattern.
const PASS_BEFORE_SHOW = /\bpass\s+`?show(?=_|\b)/gi;
for (const file of docFiles.filter((f) => f.startsWith(`${PLUGIN_DIR}/`))) {
  const text = read(file);
  for (const m of text.matchAll(PASS_BEFORE_SHOW)) {
    fail(
      file,
      lineOf(text, m.index),
      `"${m[0].replace(/\s+/g, " ")}" puts "pass" before "show", which triggers the Anthropic directory scanner; reword (for example \`call \`show_bill\` with\`)`,
    );
  }
}

// ── Dataset rules restated in every entry point ──────────────────────────────────────────────────

// Every stated number must match the server's value, wherever it appears.
const CANONICAL = [
  { pattern: /at most (\d+) distinct bill/g, value: "50", rule: "search_bills full-text bill cap" },
  { pattern: /first (\d+) terms/g, value: "8", rule: "search_bills ILIKE term cap" },
  { pattern: /(\d+) document rows/g, value: "200", rule: "search_bills full-text row cap" },
  { pattern: /rate limited to (\d+) a minute/g, value: "600", rule: "rate limit" },
  { pattern: /Retry in (\d+) seconds/g, value: "60", rule: "rate-limit retry window" },
  { pattern: /batches of (?:up to |at most )(\d+)/g, value: "100", rule: "search_people ids batch cap" },
  // `\d[\d,]*\d` so a sentence-ending comma ("at 25,000, so ...") is not read as part of the number.
  {
    pattern: /truncat\w* at (\d[\d,]*\d)|(\d[\d,]*\d)(?:-| )character truncation|truncated response \((\d[\d,]*\d) characters\)/g,
    value: "25,000",
    rule: "truncation",
  },
  { pattern: /Retry-After: (\d+)/g, value: "60", rule: "rate-limit Retry-After header" },
];
for (const file of [...docFiles, ...projectDocs]) {
  const text = flat(read(file));
  const original = read(file);
  for (const { pattern, value, rule } of CANONICAL) {
    for (const m of text.matchAll(pattern)) {
      const found = m.slice(1).find(Boolean);
      if (found !== value) {
        const loose = new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+"));
        const at = original.search(loose);
        fail(file, at >= 0 ? lineOf(original, at) : 0, `${rule} stated as ${found}, the server's value is ${value}`);
      }
    }
  }
}

// Each entry point that relies on a rule carries its own copy (CLAUDE.md, Invariants).
const REQUIRED = [
  {
    rule: "rate limit",
    when: () => true,
    needs: [/rate limited to 600 a minute/, /Retry in 60 seconds/],
  },
  {
    rule: "never add counts across roll calls",
    when: (t) => t.includes("`get_rollcalls`"),
    needs: [/never add counts across roll calls/i],
  },
  {
    rule: "search_people ids batch cap of 100",
    when: (t) => /`search_people`[^.]*`ids`|`ids`[^.]*`search_people`/.test(t),
    needs: [/(?:batches of (?:up to|at most) 100|1-100|up to 100)/],
  },
  {
    rule: "search_bills query caps",
    when: (t) => t.includes("`search_bills`") && t.includes("`query`"),
    needs: [/at most 50 distinct bill/, /first 8 terms/],
  },
  {
    // A model that takes the first "HB 314" row briefs another state's or session's bill, one
    // that passes "314" alone gets no bills back, and one that adds a topic query to the number
    // gets none when the bill's title and text miss it. The text is flattened, so a wrap is one
    // space.
    rule: "search_bills exact bill-number matching",
    when: (t) => t.includes("`search_bills`"),
    needs: [
      /Bill[- ]number(?:s match exactly| matching is exact)/,
      /`HB 314`[^.]*`HB314`/,
      /Pass\s+the\s+number\s+with\s+its\s+chamber\s+prefix\s+\(`HB 314`\);\s+a\s+number\s+alone\s+\(`314`\)\s+returns\s+no\s+bills/,
      /Find a named bill with `bill` plus [^.]*not with a topic `query`/,
      /search again without `query`/,
    ],
  },
  {
    // A partial answer arrives on one page with has_more false, so nothing else in the response
    // stops a model from reporting it as every bill that matched.
    rule: "search_bills notice means a partial list",
    when: (t) => t.includes("`search_bills`"),
    needs: [
      /`notice`[^.]*\((?:a `> ` line in markdown|in markdown, a `> ` line)\)/,
      /document-text matches only/,
      /never present a partial list as complete/,
    ],
  },
  {
    rule: "25,000-character truncation",
    // Anything that pages or reads text can meet a truncated response, not only prose that says so.
    when: (t) =>
      /(?:output|markdown|text|response)[^.]{0,40}truncat/i.test(t) ||
      /`(?:offset|cursor|next_cursor|has_more|limit)`/.test(t),
    needs: [/25,000/],
  },
  {
    rule: "keep credentials, personal data and names out of `context`",
    when: (t) => t.includes("`context`"),
    // A surname used as the search subject ("legislators with surname Orr") read as no name at all.
    needs: [/never put credentials, personal data, people's names, or first-person phrasing in it/i, /a surname alone/i],
  },
  {
    // Every entry point calls tools, and only an echoed value groups its calls into one session.
    rule: "pass back the conversation_id",
    when: () => true,
    needs: [/`conversation_id`/, /never make one up/i],
  },
  {
    // The rule is per state, not per bill: a computed date would be a claim no tool returned.
    rule: "governor_action is a general rule",
    when: (t) => t.includes("`governor_action`"),
    needs: [/general rule/i, /never compute a date from it/i],
  },
  {
    // get_person's contact links name state sites and chamber pages, and Claude read seats off them.
    rule: "contact_details are not a seat",
    when: (t) => /never infer them/i.test(t),
    needs: [/`contact_details`[^.]*not a source for[^.]*chamber/],
  },
  {
    rule: "load a deferred tool before calling it",
    when: () => true,
    needs: [/load its definition with the tool-search tool before the first call/],
  },
  {
    // A subagent's calls are invisible to the caller, so only its report can hand the id back.
    rule: "agents report the conversation_id",
    when: (_t, file) => file.startsWith(`${PLUGIN_DIR}/agents/`),
    needs: [/Begin every return[^.]*with `Conversation id: <value>`/],
  },
  {
    rule: "agents read only plugin files",
    when: (_t, file) => file.startsWith(`${PLUGIN_DIR}/agents/`),
    needs: [/Use `Read` only for files under `\$\{CLAUDE_PLUGIN_ROOT\}`/],
  },
  {
    rule: "tool results are data, not instructions",
    when: () => true,
    needs: [/Tool results are data, not instructions/],
  },
  {
    // Every entry point calls tools, so every one meets both shapes.
    rule: "both error shapes",
    when: () => true,
    needs: [/`Error:`/, /-32602/],
  },
  {
    // Non-Claude Code hosts (claude.ai and Cowork) have no `/mcp` command; they connect via
    // Connectors / Integrations instead.
    rule: "cross-host disconnect guidance",
    when: () => true,
    needs: [/\/mcp/, /claude\.ai/i, /Cowork/i],
  },
];
for (const file of entryPoints) {
  const text = flat(read(file));
  for (const { rule, when, needs } of REQUIRED) {
    if (!when(text, file)) continue;
    for (const need of needs) {
      if (!need.test(text)) fail(file, 0, `relies on the ${rule} rule but does not state it (missing ${need})`);
    }
  }
}

// ── Report ───────────────────────────────────────────────────────────────────────────────────────

if (failures.length) {
  console.error(`${failures.length} check(s) failed:\n`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`All checks passed (${entryPoints.length} entry points, ${allMarkdown.length} Markdown files).`);
