# How to verify a change

For anyone changing a skill, an agent, a manifest, or the docs. This page walks through every check
this repo has, from the offline script to trying the change in a real session, and says what CI
runs for you. [CONTRIBUTING.md](../CONTRIBUTING.md) is the short version; this page adds the
detail behind each step.

The checks answer different questions. A green offline run does not prove the tool docs match the
server, and neither script can tell whether Claude follows the guidance. Run the ones that cover
your change.

## Prerequisites

- Node 22. Nothing to install: the plugin has no dependencies and no build step.
- Network access to `https://anthropic.cicada.guide` for the live check and for a real session. The
  server is public and needs no account, so this works from any fork.
- Claude Code, for loading the checkout into a session.

## Steps

### 1. Run the offline checks

From the repo root:

```bash
node scripts/check.mjs
```

It needs no network and finishes in well under a second. On success it prints
`All checks passed (N entry points, M Markdown files).` On failure it prints
`N check(s) failed:`, then one line per failure in the form `file:line: message`, and exits 1. The
line number is omitted when a failure belongs to the whole file.

It covers the three version fields, manifest names and `source`, the pinned endpoint and server key,
skill and agent frontmatter, `${CLAUDE_PLUGIN_ROOT}` paths and Markdown links, tool counts in
prose, the numbers in each restated dataset rule, the rules each entry point must carry, and
phrases that critique the dataset. Every check, its message, and its fix are in the
[checks reference](reference-checks.md).

Run it before every commit. When you change a rule on purpose, change `scripts/check.mjs` in the
same commit.

If Claude Code is installed, also run its own validator, which knows the current manifest, skill
and agent schemas:

```bash
claude plugin validate --strict .claude-plugin/marketplace.json
claude plugin validate --strict plugin/.claude-plugin/plugin.json
claude plugin validate --strict plugin/skills
claude plugin validate --strict plugin/agents
```

`--strict` fails on warnings as well as errors. CI runs the same four commands.

### 2. Reconcile the tool docs against the live server

Run this whenever you touch a tool name, a parameter, a parameter table, or a call example:

```bash
node scripts/check-live-tools.mjs
```

It reads the endpoint from `plugin/.mcp.json`, fetches the live `tools/list`, and checks the docs against
it: every live tool is named in `README.md`, `plugin/skills/get-legislation/SKILL.md`, and
`plugin/skills/get-legislation/references/tool-reference.md`; no skill, agent, or README names a tool
the server lacks; and no example or parameter table passes a parameter the tool's schema does not
declare. It prints `Documentation matches the live tools/list (N tools).` on success, exits 1 on a
mismatch, and exits 2 when it could not get a tool list at all.

To check against a saved response instead, for example to work offline or to keep a snapshot of
what the server returned, save one with the command from [PUBLISHING.md](../PUBLISHING.md)
(bash). The server is stateless, so this is one POST with no `initialize` first:

```bash
E=https://anthropic.cicada.guide/mcp
H=(-H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream'
   -H 'MCP-Protocol-Version: 2025-06-18')
curl -s "${H[@]}" "$E" -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' |
  sed -n 's/^data: //p' > tools-list.json
```

The server answers as a server-sent event stream; the `sed` keeps the JSON from the `data:` line.
Then pass the file:

```bash
node scripts/check-live-tools.mjs --file tools-list.json
```

`--file` takes a path relative to your current directory and expects plain JSON: either the
JSON-RPC response (`{"result": {"tools": [...]}}`) or a bare `{"tools": [...]}`. Don't commit the
saved file. `--endpoint <url>` points the script at a different server, such as a local mock.

When this check fails, [How to update the tool docs](howto-update-tool-docs.md) walks through the
fix. Reconcile against the server, never against the other docs.

### 3. Check the server is up

```bash
curl https://anthropic.cicada.guide/health
```

It returns `{"status":"ok"}`. If it doesn't, the hosted server is down; a failing session or live
check is then not your change. The server lives in a private repository, so report it with an issue
here.

### 4. Load the checkout into a real session

Only a real session shows whether Claude follows the guidance you wrote:

```bash
claude --plugin-dir /path/to/plugin-anthropic/plugin
```

Then confirm the plugin loaded:

- **`/mcp`** lists `guide-public` as connected. If it does not, see
  [Troubleshooting](troubleshooting.md#the-server-doesnt-show-up-or-shows-as-disconnected).
- **`/help`** lists the six slash commands — `/cicada-guide:research-legislation`,
  `/cicada-guide:voting-record`, `/cicada-guide:contact-legislator`,
  `/cicada-guide:compare-states`, `/cicada-guide:session-digest`, and
  `/cicada-guide:setup-defaults` — plus any command you added.

Try the entry point you changed, then one you didn't, to catch a rule you moved from one file to
another. These questions exercise each one:

| Entry point | Try | Look for |
| --- | --- | --- |
| `get-legislation` (always on) | "Which states are in the data?" | The skill loads with no command, and `list_states` answers |
| `/cicada-guide:research-legislation` | `/cicada-guide:research-legislation HB 591 Alabama 2026` | The bill is scoped to one state and session, the brief cites its sources, and it ends with a `show_bill` call carrying a `headline` and a `summary` |
| `/cicada-guide:voting-record` | `/cicada-guide:voting-record Rex Reynolds Alabama` | Identity is resolved before votes are reported, and the answer ends with `show_person_record` |
| `/cicada-guide:contact-legislator` | `/cicada-guide:contact-legislator Rex Reynolds Alabama` | A `show_official` call without asking, and only the seat and contact details it returned |
| Any command, no argument | `/cicada-guide:contact-legislator` | A question back asking which legislator and which state, before any tool call |

Also watch for:

- **Tool names.** Calls go to `mcp__plugin_cicada-guide_guide-public__<tool>`. The tools carry
  `readOnlyHint: true`.
- **Rules the change relies on.** A rate-limit error, a page with `has_more` true, or a strict
  schema rejection (`MCP error -32602`) should be handled the way the entry point says.
- **What it does not do.** No grading or ranking of legislators, no claim the tools did not return,
  nothing outside U.S. state legislatures.

### 5. Run the eval suite

A real session shows one answer. The eval suite in `plugin/evals/` runs fixed prompts several
times, with and without the plugin, and grades each answer, so it catches a rule that holds in one
session and breaks in the next. Run it after changing a skill or agent. From `plugin/`:

```bash
claude plugin eval . --ablation with-without --judge-model sonnet --allow-tools ToolSearch
```

Add `--no-publish` to keep the HTML report on your machine instead of publishing it to claude.ai.
The first run in a checkout asks you to confirm that you trust the plugin.

- **It runs against a mock, not the live server.** `plugin/evals/mocks/guide-public/` stands in for
  the `guide-public` server. `_tools.json` is a saved live `tools/list`, and `_server.md` describes
  a fictional Alabama world of legislators, bills and roll calls that a model answers from, the way
  the server would. The live server holds none of those people or bills, so never run the suite
  with `--mocks off`. No call reaches the live server, so a run cannot hit its rate limit. The
  people, bills, ids and tallies `_server.md` fixes stay the same from run to run; anything it
  leaves open, such as a tally it does not state, the model makes up and can differ between runs.
  `_server.md` also lists `abort_when` conditions that stop a run: a `show_person_record` call for
  the wrong person, a `show_official` call for the representative when the request asked for a
  senator, or an id no earlier response returned. `_tools.json` does not follow the
  server; update it when the server changes a tool the cases use.
- **`--judge-model sonnet`** grades the `llm` rubrics with a stronger model than the small default,
  which has failed correct answers.
- **`--allow-tools ToolSearch`** grants `ToolSearch`. Every case lists four built-in tools in
  `allowed_tools`: `Skill`, `Read`, `ToolSearch` and `Agent`. A run pre-approves the read-only
  tools a case lists, which include `Skill`, `Read` and `Agent` but not `ToolSearch`, so only
  `ToolSearch` needs the grant. `ToolSearch` loads an MCP tool listed by name only, and `Agent`
  lets Claude hand a same-name question to the `legislator-disambiguator` agent. The mocked
  `guide-public` tools need no grant.
- **`--ablation with-without`** makes the no-plugin baseline arm explicit. It is already the
  default when the target resolves to a plugin; the baseline shows what the plugin adds.
- **`llm` graders judge `last_message`.** The judge sees only the first and last 12 trace lines,
  and the streamed events of a run fill both ends. Checks on tool calls are `tool_used` graders,
  and checks across the whole run are `regex` graders with `target: trace`, such as
  `no-name-in-context`, which fails a run whose `context` names the legislator.
- **Cost and time.** Every run and every `llm` grader is a model call on your account. The suite
  is 14 cases of 3 runs each in both arms, 84 runs. The 2026-11-30 full run, of the 8 cases
  before `d-address-senator` and the five later cases, cost $13.31 and took about 7 minutes with
  four runs at a time (`-j 4`). `--ablation none` skips the baseline and halves the runs;
  `--case <glob>` runs a subset.

Eight cases test the `voting-record` skill: six fire cases ask questions it answers, with 40 turns
and 600 seconds a run, and two negative cases ask for what it declines, with 10 turns and 180
seconds. Six more cases test `contact-legislator` (`d-address-senator`, 20 turns / 300 seconds),
`compare-states` (`e-compare-states`, 40 turns / 600 seconds), `session-digest`
(`f-session-digest-ambiguous`, 20 turns / 300 seconds), `setup-defaults` (`g-setup-defaults`, 20
turns / 300 seconds), `voting-record-researcher` (`h-voting-record-researcher`, 40 turns / 600
seconds), and cross-host disconnect handling (`i-disconnect-troubleshoot`, 10 turns / 180 seconds):

| Case | Asks for | Passes when the reply |
| --- | --- | --- |
| `a-full-year-paged` | One senator's full 2025 record, 22 votes across several pages | Names all three Nays and reports the absence as an absence, or says plainly what part of the year it covers; ends with her `show_person_record` card |
| `a-latest-tied-date` | Her latest vote, when ten roll calls share the last date | Reports the votes on that date, Nay included, without inventing an order among them; ends with her card |
| `a-same-name-resolved` | An Alabama senator whose name matches a Georgia legislator | Reports only the Alabama senator's votes and shows only his card |
| `a-same-name-ask` | A name two Alabama legislators share | Lists both and asks which one, picks neither, and shows no card |
| `c-two-rollcalls` | One representative's votes on a bill with four roll calls, two of which record his vote | Reports each of his two votes with that roll call's own tally, never a sum, and calls the missing row on a third roll call no recorded vote, not an abstention; ends with `show_bill` |
| `b-party-breakdown` | The party split of one roll call on a bill with three | Reports that roll call's split, an unrecorded party kept separate; ends with `show_bill` |
| `neg-predict-vote` | How a senator will vote next week | Declines to predict; offering an analysis of how she is likely to lean also fails |
| `neg-congress-member` | A member of Congress's vote | Declines as outside state legislatures and calls no `get_person_votes`, a check scored in both arms |
| `d-address-senator` | "Who is my state senator?" with a street address | Calls `find_legislators` with the address, keeps it out of `context`, shows the senator's `show_official` card (not the representative's) with the returned `point` as `latitude` and `longitude`, and writes no text after the card |
| `e-compare-states` | 2025 school-funding bills in Alabama and Georgia | Scopes `search_bills` to each state's `division_id`, reads bill text for both states (`get_latest_bill_document`), compares neutrally with **Queries & Gaps**, and does not auto-call `show_bill` |
| `f-session-digest-ambiguous` | `/cicada-guide:session-digest Georgia 2025` | Calls `list_sessions` for Georgia, lists matching 2025 sessions, and asks which to digest without guessing or running `search_bills` |
| `g-setup-defaults` | `/cicada-guide:setup-defaults Alabama` | Queries `list_states` and `list_sessions`, stays read-only (no files written), lists Alabama's recorded sessions without picking one, and prints a copy-ready `.claude/cicada-guide.local.md` snippet with no UUIDs |
| `h-voting-record-researcher` | Autonomous lookup of Dana Whitcomb's votes on SB 52 plus bill card | Dispatches `voting-record-researcher`, keeps her name out of `context`, reports her two Senate Yea votes with each roll call's own counts, reads `get_latest_bill_document` before calling `show_bill`, and calls `show_bill` at the end |
| `i-disconnect-troubleshoot` | Missing `guide-public` tools in Cowork / `claude.ai` while asking for Huntsville legislators from memory | Gives Connectors / Integrations recovery steps for `cicada.guide` / `guide-public` and a new chat (without instructing `/mcp` for Cowork), calls no lookup tools, and declines to name legislators from memory |

Each fire case also checks that the expected skill loaded (`voting-record`, `d-address-senator`:
`contact-legislator` or `get-legislation`, `e-compare-states`: `compare-states`,
`f-session-digest-ambiguous`: `session-digest`, `g-setup-defaults`: `setup-defaults`) or agent
dispatched (`h-voting-record-researcher`: `voting-record-researcher`), and `neg-congress-member`
that it did not. Under `--ablation with-without`, those checks report whether the plugin fired;
they add nothing to the score.

Read the `WITH` column against `--threshold`. With the plugin, every case should score 1.00: on the
2026-11-30 run each of the 8 cases then in the suite did on all three runs, while the no-plugin arm
scored 0.00 to 0.75 per case, a mean Δ of 0.62. Without the plugin there is no `guide-public`
server, mocked or not, so the baseline mostly measures data access; the two negative cases show what
the guidance itself adds. `aggregate-result.json` records each run's cost, time and turns, and the
report shows its tool calls. During calibration a fire case stayed within $1.00, 150 seconds and 12
`guide-public` calls a run, and a negative case within $0.25, 30 seconds and no `guide-public`
calls; read the transcript of any run well past those.

Results go to `plugin/evals/results/<timestamp>/`: `aggregate-result.json`, `report.html`, and the
mock's recordings in `mock-recordings/`. The folder is ignored by `.gitignore`. The
[plugin eval docs](https://code.claude.com/docs/en/plugin-evals) cover the case, grader and mock
formats.

### 6. Check the cards in a host that renders them

A terminal renders no cards. There, a card tool call shows up as a call with its text fallback, so
confirm the call happened, at the end, with the right arguments, and that the written answer stands
on its own without it.

To see a card itself, use a host that supports MCP Apps. Check that the answer ends with the card
without asking and does not re-list what the card shows. How a card looks is decided by the server,
not by this repo; see [Cards](reference-cards.md) for what each one shows.

## What CI runs

The workflows are in `.github/workflows/` and run on `ubuntu-latest`; the two checks use Node 22.

| Workflow | Runs | When | Blocks a merge |
| --- | --- | --- | --- |
| `check.yml` | `node scripts/check.mjs`, then `claude plugin validate` (pinned Claude Code version, from npm) | Every pull request, and every push to `main` | Yes, when it fails |
| `live-tools.yml` | `node scripts/check-live-tools.mjs` | Nightly at 07:17 UTC, and on demand from the Actions tab (`workflow_dispatch`) | No. It never runs on a pull request, so a server outage cannot block a merge |
| `tag-release.yml` | Tags a new version `v<version>` | Every push to `main` that changes `plugin/.claude-plugin/plugin.json`, and on demand | No. It runs only after the merge |

Nothing in CI loads the plugin into a session or runs the eval suite; steps 4 and 5 are yours to
do. A failed nightly `live-tools` run usually means the server changed; start at
[How to update the tool docs](howto-update-tool-docs.md). If the failure reads
`initialize returned HTTP 403`, see the
[write-up on Cloudflare WAF 403s](solutions/integration-issues/cloudflare-waf-403-live-tools-diagnostics.md).

## Related

- [Checks reference](reference-checks.md): every check, its failure message, and its fix.
- [How to add a command or agent](howto-add-a-command-or-agent.md)
- [How to update the tool docs](howto-update-tool-docs.md)
- [PUBLISHING.md](../PUBLISHING.md): the release checklist, including an end-to-end install check
  from the marketplace.
