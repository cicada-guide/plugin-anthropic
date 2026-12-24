# Changelog

All notable changes to the plugin. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Each version is tagged `v<version>` on the commit that
bumped it, and dated by that commit.

The hosted server is unversioned and changes independently. Entries here record changes to the
plugin's guidance, including updates made to match what the server returns.

## [Unreleased]

### Changed

- The plugin's `displayName` is now "Guide" and its author name "Cicada", in the plugin manifest
  and its marketplace entry, so the plugin directory no longer
  reads the listing as resembling another plugin's name. The plugin `name`, `cicada-guide`, and
  every command and tool name are unchanged.

- Updated to match the server: the README's privacy section says what signing in adds. A signed-in
  caller's calls are linked to their Clerk account ID in the server's analytics, and their activity
  is reported to Clerk, without arguments or results. Signing in stays optional, and calls made
  without it stay anonymous.

- Updated to match the server: `read_pdf_bytes` returns at most 512,000 bytes a call, which is also
  its default, so the next chunk starts at `offset + byteCount` whatever `chunk_size` asked for. A
  source that ignores Range is read for files up to 10 MB, down from 20 MB. The base64 bytes come
  only in `structuredContent` with `response_format: "json"`, and the tool reference lists its two
  new messages, for too many PDF reads and for a busy reader.

- Updated to match the server: `read_pdf_bytes`, which draws PDFs in the bill card, opens documents
  from more legislature sites. It follows up to three redirects, each to an `https` address on the
  server's allowlist, where it used to refuse them, and it accepts a PDF the source sends without a
  `Content-Type`. The tool reference lists the two new redirect messages.

- Updated to match the server: `find_legislators` takes 60 street-address lookups a minute from one
  IP address. Past that it answers `Error: Too many address lookups. Retry in 60 seconds, or look
  the seat up by zip, or by state and district.` ZIP code, map point and district lookups do not
  count. The tool reference, the workflow and `/cicada-guide:contact-legislator` say what to do.

### Added

- Updated to match the server: **`find_legislators` finds your state legislators by place.** Give
  a street address, a ZIP code, a map point, or a state and district number, and it returns each
  matching state legislative district with the legislators recorded in its seat. An address is
  matched by the U.S. Census Bureau geocoder, and Claude names the address it matched for you to
  confirm. A ZIP code can span several districts; Claude lists them with the share of the ZIP code
  each covers and asks for your street address. When several legislators come back and you named no
  chamber, Claude asks which one. A district with no legislator recorded is reported as such, never
  guessed, and a last recorded holder whose term ended is reported as possibly no longer holding the
  seat. Documented in the README, the `get-legislation` skill, the tool reference, and a new
  "Find a legislator by address, ZIP or district" workflow.
- **"Who is my state senator?" gets an answer.** `/cicada-guide:contact-legislator`,
  `/cicada-guide:voting-record` and the `get-legislation` skill ask for a street address, ZIP code,
  or district and look the seat up with `find_legislators`, where they used to ask for the
  legislator's name. The address never goes into the `context` string. The
  `legislator-disambiguator` agent, which cannot ask, tells the caller to do the same.
- Three new slash-command skills:
  - `/cicada-guide:compare-states <topic> <states...> [year]` — compares legislation on a topic or
    named bills across two or more U.S. states (or DC) side by side, grounded in
    `get_latest_bill_document` text, with a neutral comparison table and **Queries & Gaps**.
  - `/cicada-guide:session-digest [state] [year or session] [topic or bill numbers]` — summarizes
    activity in one resolved legislative session (Mode A, capped to one page when unfiltered) or
    sweeps recorded statuses across multiple named bill numbers (Mode B).
  - `/cicada-guide:setup-defaults [state] [session]` — strictly read-only helper that queries
    `list_states` and `list_sessions` to output a copy-ready `.claude/cicada-guide.local.md`
    snippet without creating or editing any files on disk.
- Two new subagents:
  - `multi-state-researcher` (`color: cyan`) — runs 3+ state topic or multi-state bill-text
    comparisons autonomously and returns **States & Sessions Checked**, **Findings by State**,
    **Cross-State Summary**, **Gaps**, and **Card to show**.
  - `voting-record-researcher` (`color: green`) — runs heavy multi-page `get_person_votes`
    histories, JSON `bill.subjects` topic sweeps, and chamber roll calls exceeding 500 rows
    (`get_votes` plus batched `search_people` `ids`) autonomously and returns a structured report
    with card arguments.
- Maintainer `PostToolUse` hook in `.claude/settings.json` running `scripts/hook-check.mjs` (tested
  by `scripts/test-hook-check.mjs`) so edits under `plugin/` or `.claude-plugin/` trigger
  `scripts/check.mjs` automatically during plugin development; `plugin/` itself continues to ship
  no hooks or scripts.
- `scripts/check.mjs` now enforces cross-host disconnect guidance (`/mcp`, `claude.ai`, and
  `Cowork`) on every entry point and rejects `pass` immediately before `show` in `plugin/skills/`
  and `plugin/agents/`.

### Changed

- The `llm_model` guidance in the `get-legislation` skill and the tool reference says to take the
  model identifier from the system prompt only, where it used to say "system prompt or environment".
  The plugin never read anything from the machine for it; the new wording just stops it reading
  that way.

- Updated to match the server: card URIs follow the server's new shells, `bill-results-v21`,
  `bill-workspace-v26`, `legislator-record-v25` and `official-card-v17`. A card's own tool calls
  now carry the model and conversation id the opening call passed, for the server's analytics;
  what the cards show is unchanged, and earlier URIs still load the current card.
- Updated to match the server: `show_official` takes optional `latitude` and `longitude`, passed
  together, such as `find_legislators`' `point`. With them the contact card opens its district map
  with that place marked and makes no browser location request. The card no longer says "Location
  blocked": where the host refuses location, its location toggle is hidden. Card URI
  `official-card-v18`; earlier URIs still load the current card.
- Updated to match the server: the legislator record's session list stops at about five rows and
  scrolls. Card URI `legislator-record-v26`; earlier URIs still load the current card.
- **No text after the contact card.** In a host that renders cards, anything Claude needs to say
  about a legislator (the address it matched, a seat other than the one you asked about, a recorded
  term that ended) comes in a short message before the `show_official` card, and the answer ends
  with the card. Hosts without cards still get the written answer from the text version.
- Privacy: the README says the address, ZIP code and coordinates passed to `find_legislators`, and
  a place passed to `show_official`, are kept out of the server's analytics and logs; that a street
  address goes to the U.S. Census Bureau geocoder; and that Cloudflare can keep that request in its
  sampled request traces for a limited time.
- `scripts/check-live-tools.mjs` checks backticked `find_` names against the live server too.
- Cross-host disconnect guidance across all 11 entry points, `README.md`, `docs/troubleshooting.md`,
  and `docs/howto-add-a-command-or-agent.md` now covers **claude.ai** and **Cowork**
  (**Connectors** / **Integrations**) alongside Claude Code (`/mcp`).
- Synchronized entry-point inventories and contributor docs across
  `plugin/skills/get-legislation/SKILL.md`, `README.md`, `docs/architecture.md`, and
  `docs/reference-commands-and-agents.md` for all seven skills and four subagents.

### Removed

- **The eval suite.** `plugin/evals/`, its cases and the mock `guide-public` server they ran
  against are gone, along with the eval step in
  [How to verify a change](docs/howto-verify-a-change.md) and in the maintainer harness. `plugin/`
  now holds only what ships. Check guidance changes by loading the checkout into a real session.

## [0.13.0] - 2026-12-01

### Removed

- **The promptfoo runner.** `promptfoo/` and its how-to, `docs/howto-run-promptfoo.md`, are gone.
  It could not mock an MCP server, so on the mocked eval suite it would have queried the live
  server, which holds none of the cases' people or bills, and it did not grant `Agent`. Run the
  suite with `claude plugin eval`.
- **The slash commands pre-approve no tools.** `/cicada-guide:research-legislation`,
  `/cicada-guide:voting-record` and `/cicada-guide:contact-legislator` no longer carry
  `allowed-tools`, so their tool calls follow your own permission settings and may ask first. The
  plugin directory accepts that key only with plain `Read`, `Grep`, `Glob` and `LS`.
- **Installs older than 0.12.0 no longer connect.** The server retired `public.cicada.guide` on
  2026-11-25, so `https://public.cicada.guide/mcp-anthropic` (0.9.0 through 0.11.11) and
  `https://public.cicada.guide/mcp` (earlier releases) no longer resolve. Update the plugin, or
  point a connector at `https://anthropic.cicada.guide/mcp`. The server answers only on
  `anthropic.cicada.guide` from now on.

### Changed

- Updated to match the server: signing in is now optional rather than unsupported. The server
  publishes OAuth sign-in metadata through `https://clerk.cicada.guide`, so some hosts, such as
  claude.ai, offer a sign-in on connect, while every tool stays open to anonymous callers and the
  plugin sends no token. The README, `SECURITY.md`, the troubleshooting page (including the 401 an
  expired token gets) and the architecture page say so.
- **The eval suite tests the `voting-record` flow against a mocked server.** `plugin/evals/` now
  holds eight cases, each run three times with and without the plugin (48 runs), against a
  fictional Alabama world in `plugin/evals/mocks/guide-public/` instead of the live server: a
  full-year record across pages, a latest vote on a date ten roll calls share, a same-name senator
  to tell apart and a shared name to ask about, one representative's votes on a bill with four roll
  calls, where a missing row is no recorded vote, a party breakdown, and two requests to decline, a
  vote prediction and a member of Congress's vote. The live-server cases are gone. `llm` graders
  judge only the final reply; tool calls and the `context` string are checked by `tool_used` and
  `regex` graders. Run it from `plugin/` with
  `claude plugin eval . --ablation with-without --judge-model sonnet --allow-tools ToolSearch`;
  see [How to verify a change](docs/howto-verify-a-change.md#5-run-the-eval-suite).
- `/cicada-guide:contact-legislator` and `/cicada-guide:research-legislation` each end with a short
  worked example: a request, the calls in order, and what the reply says and leaves out. The rule
  for passing contact values on as recorded is reworded with the same meaning in every entry point
  that carries it, and the `get-legislation` references point to its **Cards** section for the
  `show_bill` headline and summary rules, card show-bill requests and card selection updates
  instead of repeating them.
- **The plugin moved to `plugin/`.** The marketplace entry's `source` is now `"./plugin"`, and the
  manifest, `.mcp.json`, skills, agents and icon live in that folder, which holds nothing else.
  Installs through `/plugin marketplace add cicada-guide/plugin-anthropic` pick it up on update
  with no change; a `claude --plugin-dir` checkout now points at `plugin/`, and the eval suite
  moved with it to `plugin/evals/` (`claude plugin eval plugin`). Maintainer files (`scripts/`,
  `docs/`, `.claude/`) stay at the repo root, outside the folder the plugin directory reviews.
- `plugin.json` now names its icon (`icon`) and the server's privacy policy (`privacyPolicyUrl`,
  `https://anthropic.cicada.guide/privacy`), and the icon is a plain SVG with no CSS.
- Updated to match the server: the README's privacy section and `SECURITY.md` now say the server
  records the result each tool call returned, as its privacy policy has since 2026-11-25.
- Updated to match the server: card URIs follow the server's new shells, `bill-workspace-v25`,
  `legislator-record-v24` and `official-card-v16`. Card photos
  (`photo_url`, now `https://anthropic.cicada.guide/photos/<id>`), the PDF viewer and the privacy
  policy (`https://anthropic.cicada.guide/privacy`) load from `anthropic.cicada.guide`, and the
  docs no longer name `public.cicada.guide` as a live host.
- Updated to match the server: `search_bills` filters combine, so a bill must match every one.
  Every entry point that searches bills now says to find a named bill with `bill` plus a state or
  session filter, not a topic `query`, and to search again without `query` when a search with
  both comes back empty; the tool reference quotes the server's message for that case, the
  workflows recovery table has a row for it, and `check.mjs` requires the rule wherever
  `search_bills` appears (`voting-record` now restates the `query` caps too).
  The tool reference also notes that every input schema except `get_more_tools`'s declares
  `additionalProperties: false`, and that `get_more_tools` carries
  `annotations.title: "Get More Tools"`, `readOnlyHint: true` and `openWorldHint: false`.
- Updated to match the server: the `search_bills` results card URI is now `bill-results-v20`,
  which shows a partial answer's `notice` above the list.
- Updated to match the server: a broad `search_bills` `query` whose title-word match takes too
  long can answer with only the bills whose document text matched, carrying a new `notice` field
  (a `> ` line in markdown) that says so and what to add. Every entry point that searches bills
  now says to relay it: the list covers document-text matches only, suggest the narrowing the
  notice names, and never present a partial list as complete. Such an answer comes only at
  `offset` 0, with `has_more: false`, no `next_offset`, and possibly fewer than `limit` bills; the
  tool reference, workflows and cards reference document it.
- Updated to match the server: a `search_bills` timeout under a `session_name` that matched
  several sessions, with no `division_id` or `session_id`, now says how many sessions it matched
  and to add a `division_id` from `list_states`. The tool reference quotes both timeout texts, and
  every entry point that searches bills says to narrow with a `division_id` (or a `session_id`) and
  retry rather than report no bills. The troubleshooting page covers both cases.
- Updated to match the server: a `search_bills` page can come back empty with `has_more: true`
  when its bills changed during the search. The entry points now say to keep following
  `next_offset` while `has_more` is true, even on an empty page.

## [0.12.8] - 2026-11-24

### Changed

- The `legislator-disambiguation` eval's `seat-from-tool` grader fails a reply that states a seat
  from memory, even a correct one, and one that suggests an earlier or other seat no recorded seat
  shows ("he served in the Alabama House first"). The judge first checks the trace for a
  `show_official` or `show_person_record` result, or an agent report quoting one. Under the old
  wording it had passed two no-plugin runs that answered Hatcher from memory. Re-grading the twelve
  saved runs from the last two full promptfoo runs, both arms, failed those two and changed no other
  verdict.
- `legislator-disambiguator` reads each candidate's recorded seat first and probes their votes only
  where the seat leaves a gap: no seat on record, seats that cannot separate the candidates, or a
  session or year to check. It used to probe every candidate's votes and resolve the state through
  `list_states`, then read the same state off the seat. In the `legislator-disambiguation` eval, its
  runs made 5.3 MCP calls on average instead of 7.3, with 2 `get_person_votes` calls in 3 runs
  instead of 6, and every run passed.
- `voting-record` restates that `search_bills` bill numbers match exactly, in either stored
  spelling, but repeat across sessions and states, where Path C resolves a bill by number. It was
  the one entry point that called `search_bills` without it. `scripts/check.mjs` now requires that
  rule in every entry point that names `search_bills`.
- Every entry point that calls `search_bills` says to pass a bill number with its chamber prefix
  (`HB 314`), because a number alone (`314`) returns no bills; the get-legislation workflows
  reference says so too. Before, only the tool reference's parameter table said it.
  `scripts/check.mjs` now requires the sentence wherever it requires exact bill-number matching.

## [0.12.7] - 2026-11-06

### Changed

- `legislator-disambiguator` ends a `RESOLVED` report with a `FOR THE REPLY` line: the seats it
  lists are the only ones, and the card's links and email are not seats. The main conversation
  shows the card from `show_official`, whose contact links can name another chamber, and it does not
  always load `get-legislation` first. In eval runs it then suggested Kirk Hatcher once held a House
  seat because one of his links is an `ALRepresentative.aspx` page. `legislator-disambiguation`
  failed 2 of 3 runs before this change and passed 6 of 6 after it.
- The contact-link rule in `get-legislation`, `contact-legislator`, `voting-record`, `tool-reference.md`
  and `workflows.md` now covers any tool's `contact_details`, `show_official`'s and
  `show_person_record`'s included, rather than only `get_person`'s, and rules out using a link to
  suggest an earlier or other seat even as a hedge.

## [0.12.6] - 2026-11-04

### Changed

- The README's tool table describes `get_person` as one legislator's stored record and points
  contact requests at `show_official`, matching the server's updated `get_person` description.

## [0.12.5] - 2026-11-03

### Added

- `promptfoo/` runs the `evals/` cases under promptfoo, for its results viewer and side-by-side
  model comparisons. It reads each case's `prompt.md` and graders rather than copying them, loads
  this checkout as a plugin through the Claude Agent SDK, and keeps the no-plugin baseline arm. It
  has its own `package.json`; the plugin still has no dependencies. See
  [How to run the evals under promptfoo](docs/howto-run-promptfoo.md).

## [0.12.4] - 2026-11-03

### Changed

- `references/tool-reference.md` documents `get_latest_bill_document`'s `fallback_from`. When the
  newest version has no readable text, the server now returns the stored text of the newest older
  version that has some: `item` is that version, and `fallback_from` names the newest and why. Claude
  labels the text as that older version, never as the newest.
- The bill card's URI follows the server's new shell, `bill-workspace-v24`. When the newest version
  can't be shown, the card offers the older version's stored text under its own name.

## [0.12.3] - 2026-11-03

### Fixed

- The always-on `get-legislation` skill loads again. Since 0.11.11 its `description` held an
  unquoted ": ", so its frontmatter was not valid YAML and Claude Code left the skill out of the
  model's list. Its slash command still worked, but requests that no other skill matched ran
  without its rules: federal bills and predictions were not declined, and ambiguous bill numbers
  were not asked about.

### Changed

- `get-legislation` now loads for a question about Congress, a local ordinance, a ballot measure,
  a regulation or a non-U.S. legislature, and declines it without answering from general
  knowledge: no provisions, votes, dates or outcome, even with a caveat. It names where the
  official record is and offers state legislation instead. Its description used to say "Not for"
  those, so the skill never loaded and Claude described H.R. 1 from memory. `bill-brief-researcher`
  carries the same rule.
- `get-legislation` stops and asks when a bill number matches bills in more than one session and
  the request names none, as `research-legislation` already did. It lists each one and describes
  none until the user chooses. In eval runs, "What does Texas HB 26 do?" was answered with the
  newest of four.
- `get-legislation` and `legislator-disambiguator` no longer say what chamber or state a contact
  link names, or suggest it points to an earlier seat.
- `bill-brief-researcher` and `legislator-disambiguator` are trimmed under the 10,000-character
  cap the plugin-dev guidance sets for a subagent's prompt, from 14,564 and 11,545 characters to
  9,999 and 9,687. Repeated explanations are cut; every restated dataset rule, output format,
  section heading and edge case stays, and `scripts/check.mjs` still finds each required phrase.
  This redoes the trim from the 2026-11-02 draft against the rules added since.

### Added

- `scripts/check.mjs` fails on an unquoted ": " or " #" in a frontmatter value.

## [0.12.2] - 2026-11-02

### Changed

- Every skill and agent that calls `show_bill` writes the `headline` like a neutral news headline:
  a verb saying what the bill does, with no loaded or promotional words and no claim of passage.
  When the bill row's `headline` field has text of at most 120 characters, Claude passes it;
  when it is `null`, Claude writes one. The guidance used to say never to copy that field.
- When a bill's text could not be read, the headline comes from the official title alone, not
  from subject tags, even when it then says little about the bill. In eval runs Claude had written
  "Addresses construction defect claims and repair remedies" for a bill titled only "Relating To
  Remedies."

### Added

- Eval graders for the headline: `bill-brief` fails one that is loaded, claims passage or only
  repeats the title, and `text-unavailable` fails one built from subject tags.

## [0.12.1] - 2026-11-02

Server changes only. The plugin's guidance already describes what the server now returns, so no
skill, agent or doc changed.

### Changed

- Bill titles and headlines come back with HTML character references decoded: `&amp;`, `&quot;`,
  `&#39;` and `&#x27;` reach cards and answers as `&`, `"` and `'`. The search results card had
  shown one title as "Restraint &AMP; Seclusion Act".
- `get_person_votes` gives a vote whose own row names no bill the bill its roll call is on, so the
  legislator record and official cards show that bill instead of "No bill linked". `bill` is
  `null` only for roll calls attached to no bill, as the tool reference says.
- `get_person_votes`' `session_id` filter and `include_sessions` place such a vote in its roll
  call's bill's session. Filtering one California senator's record to 2025-2026 had left out
  2,233 of her votes.

## [0.12.0] - 2026-11-02

### Changed

- Calls are rate limited to 600 a minute per IP address, up from 60, and every skill, agent and
  doc that restates the limit says so. Hosted clients such as claude.ai call from a few shared IP
  addresses, so all of their users share one limit. The retry window is still 60 seconds.
- The health checks in `PUBLISHING.md`, the docs and `CONTRIBUTING.md` call
  `https://anthropic.cicada.guide/health`, the endpoint's own host. `public.cicada.guide/health`
  stayed green while `anthropic.cicada.guide` did not resolve.
- The plugin's MCP endpoint is `https://anthropic.cicada.guide/mcp`, the same server on a new
  hostname. The server still answers `https://public.cicada.guide/mcp-anthropic` and
  `https://public.cicada.guide/mcp`, so copies installed before this release keep working. Card
  photos and the PDF viewer still load from `public.cicada.guide`.
- `/cicada-guide:research-legislation`, `/cicada-guide:voting-record`, and
  `/cicada-guide:contact-legislator` pre-approve the read-only `guide-public` tools they call, by
  name, in `allowed-tools`, so they run without a permission prompt per tool. Before, a headless or
  non-interactive run stopped at the first call. A tool the server adds later still asks.
- The getting-started tutorial no longer says the tools are marked as not read-only; each is
  marked `readOnlyHint: true`.
- Every skill and agent says a surname alone, and the name a search is for, count as names to keep
  out of `context`, with an example of each. In eval runs Claude had written `context` such as
  "Searching for legislators with surname Orr" and "one Hatcher candidate".
- `scripts/check.mjs` fails an entry point that carries the `context` rule without that clause.
- The `legislator-disambiguation` eval knows Tom Hatcher (R), Tennessee Senate District 2, whom an
  unfiltered search also returns, so a reply that rules him out by his recorded seat passes. It
  also fails a reply that infers a past seat from a link.

### Added

- `scripts/check.mjs` fails a skill `allowed-tools` entry that is not one named `guide-public`
  tool, and `scripts/check-live-tools.mjs` fails one the live server lacks.
- `scripts/check.mjs` fails when `docs/reference-checks.md` does not quote the User-Agent that
  `scripts/check-live-tools.mjs` sends. That User-Agent now names the
  `cicada-guide/plugin-anthropic` repository.

## [0.11.11] - 2026-11-02

### Changed

- A legislator's state, chamber, and district come only from `show_official` or
  `show_person_record`. Every skill and agent that carries this rule now says the links, email
  addresses, and web pages in `get_person`'s `contact_details` are not a source for them. Asked for
  "the Democratic state senator named Hatcher", Claude had read the chamber off a page named
  `ALSenator.aspx` and an `@alsenate.gov` address rather than the recorded seat.
- `get-legislation`, `voting-record`, and `contact-legislator` dispatch `legislator-disambiguator`
  when several candidates must be told apart by chamber or district. They previously ruled out
  `show_official` per candidate and named no other way to read a seat. With one candidate left,
  the card call they already end with returns the seat.
- `get-legislation` and `legislator-disambiguator` trigger on a surname given with a chamber or
  party. Before, that question loaded neither, so none of the rules above reached the conversation.

### Added

- An eval case, `legislator-disambiguation`, that fails a seat taken from contact details.
- `scripts/check.mjs` fails an entry point that carries the "never infer" seat rule without the
  `contact_details` clause.

## [0.11.10] - 2026-11-02

### Changed

- Card URI follows the server's new shell: `official-card-v15`. Each vote in the contact card's
  Recent votes panel names its roll call's motion, so several votes on one bill read apart; a
  Texas record vote number (`RV#158`) shows beside the date.

## [0.11.9] - 2026-11-02

### Changed

- Card URI follows the server's new shell: `legislator-record-v23`. The record card fills its session
  picker from one `get_person_votes` call instead of one per session of the state, so opening a
  record costs two tool calls rather than about 27 and no longer runs into the 60-a-minute limit.
- `get_person_votes` documents `include_sessions`, which returns `sessions`, every session the
  legislator has a recorded vote in (`null` under a category, session or date filter, or when the
  lookup failed).

## [0.11.8] - 2026-11-02

### Changed

- Card URI follows the server's new shell: `bill-results-v19`. Each bill result names its session
  after its state and shows its path to becoming law as a progress track, both as the bill card does.

## [0.11.7] - 2026-11-02

### Changed

- Card URI follows the server's new shell: `bill-results-v18`. Each bill result names its state
  beside the bill number, so same-numbered bills from different states are told apart.

## [0.11.6] - 2026-11-01

### Changed

- Card URI follows the server's new shell: `legislator-record-v22`. The record card's tally shows the
  legislator's whole recorded record, with a caption saying what it covers.
- `get_person_votes` documents `include_totals`, which returns `totals` across all sessions (`null`
  under a category, session or date filter, or when the count is unavailable).
- Updated to match the server: `show_bill`'s `summary` has no length cap. A summary over 1,500
  characters used to fail with `-32602`; the headline keeps its 120-character cap.

## [0.11.5] - 2026-10-07

### Added

- A `text-unavailable` eval case: Hawaii HB 420 (2025), whose text Hawaii's site will not serve to
  an automated request. The reply must say the text could not be read and why, point to where it
  is, and add nothing beyond the title.

## [0.11.4] - 2026-10-06

### Changed

- Card URIs follow the server's new shells: `bill-workspace-v23`, `bill-results-v17`,
  `official-card-v14` and `legislator-record-v21`. The results card now shows three bills inline,
  with "Show all N" opening full screen before "Show more" pages on.
- `search_people` with every id missing now returns an empty page whose `unresolved_ids` lists
  them all, beside the explanatory text; the tool reference and the legislator-disambiguator agent
  say so.
- `read_pdf_bytes` carries `_meta.ui.visibility: ["app"]` on the server: the bill card's PDF viewer
  is its caller, and a host that honors MCP Apps visibility does not offer it to the model.
- `get_latest_bill_document` now returns `text_unavailable` with a `null` text, saying why
  (`refused`, `not_text`, `no_url`, `too_large` or `fetch_failed`). The tool reference documents
  it, and the get-legislation and research-legislation skills and the bill-brief-researcher agent
  tell the user where the text is when a state's site turned the request away.

## [0.11.3] - 2026-10-06

### Added

- `references/governor-action.md`: each state's governor deadline during session and after
  adjournment, whether an unsigned bill becomes law or is pocket vetoed, and the default effective
  date, with how to use it. Illinois, Maine, Michigan, New Hampshire, Oregon, Pennsylvania and Utah
  were checked against their constitutions or statutes. `get_bill_dossier` now returns the bill's
  state's rule as `governor_action`. The always-on skill, `research-legislation` and
  `bill-brief-researcher` give its summary as the state's general rule when the record shows a bill
  passed, never as this bill's deadline or outcome, and `check.mjs` fails an entry point that
  mentions `governor_action` without saying so.

### Changed

- Card resource URIs `bill-workspace-v22`, `bill-results-v16` and `legislator-record-v20`. Earlier
  URIs still resolve. No card shows a synopsis. On the bill card:
  - The line under the path shows the latest passage vote rather than the latest roll call.
  - "After passage" folds the state's governor rule behind a button.
  - Every status tag carries its date.
  - A status of exactly `Passed`, or a Chaptered version, shows as Enacted, and a status reads
    "Recorded status: Passed" rather than "not yet law".
- A status of exactly `Passed` is described as the bill's final status, dated when it became law,
  in the always-on skill, `research-legislation`, the tool reference and the workflows, so Claude
  and the bill card agree.
- A `null` `text_source` is reported as text that could not be read, not text that does not exist,
  and points to the bill card's Documents tab, which can display the document.

### Removed

- Every use of a bill's synopsis. The skills, agents, references and docs describe a bill from its
  title and its text only, and no longer offer the synopsis as a fallback, a search field or a card
  label. The server stopped reading it in the same release window. `check.mjs` fails any runtime or
  project doc that mentions one.

## [0.11.2] - 2026-10-06

### Changed

- Card resource URI `bill-workspace-v19`, after the bill card's Overview gained a Passed step
  between Enrolled and Enacted, and its status line became the latest roll call with its date and
  tally (the recorded status when the bill has none). Earlier URIs still resolve.

## [0.11.1] - 2026-10-06

### Changed

- Both agents now start every return with `Conversation id: <value>`, the `conversation_id` their
  calls used, and put it in the card arguments they return (`show_bill`, `show_official`,
  `show_person_record`), so the caller passes it even without the always-on skill. An agent that
  made a conversation's first call had no way to hand the id back, so the bill card and later
  calls started a new analytics session. `check.mjs` fails an agent that drops the line.

## [0.11.0] - 2026-10-06

### Added

- `get_more_tools` in the tool lists. The server now advertises it, from its analytics library:
  it returns no data and records a note on a capability the tools lack. The always-on skill says
  to call it only after the other tools cannot serve a request, and to keep names out of its
  `context`. The README's privacy section describes it, and the generic `context` note the
  server records when a model omits one.
- A `displayName`, "cicada.guide", in the plugin manifest and its marketplace entry, so plugin
  lists show the product name rather than the `cicada-guide` id. Commands still use the id.
- `conversation_id` guidance in every skill and agent. The server now adds an optional
  `conversation_id` to every tool and returns one, in `_mcp_instructions.conversation_id` and a
  final `{"conversation_id":"…"}` block, when a call has none; passing that value back groups one
  conversation's calls into a single analytics session. Each entry point says to pass it back
  unchanged and never make one up, the always-on skill says to hand it to a subagent in its prompt,
  and both agents use the one they are given. The tool reference documents the parameter, the
  README's privacy section names it, and `check.mjs` fails an entry point that omits the rule.

### Changed

- The install command is now `/plugin marketplace add cicada-guide/plugin-anthropic`, the
  repository's current name. The manifests' `homepage` and `repository`, the README and the docs
  name it the same way.
- Contact replies no longer offer a web search for a missing phone number or address. In
  `claude plugin eval`, two of three `contact-recorded-only` runs ended with "I can do that if you
  want" after saying none was on record. Every entry point that reports contact details now says
  not to offer one; the case passed five of five after the change.
- A bill answer delegated to `bill-brief-researcher` now ends with the bill card. The agent's
  brief carried the `show_bill` arguments, but a session that went straight to the agent without
  the always-on skill never called the card. The agent's description and the brief now tell the
  caller to show it, and the always-on skill says the same. The `bill-brief` eval now grades
  Claude's text across the whole reply, since the final message can be a note after the card.
- Card resource URI `bill-workspace-v17`, after the bill card's "Who voted how" stopped loading
  forever when several floor votes share the newest date. Earlier URIs still resolve.
- Card resource URI `official-card-v12`, after the official card's contact buttons stopped
  overlapping: four buttons now sit two by two, and a dropdown chevron sits beside its icon.
  Earlier URIs still resolve.
- Card resource URIs `bill-workspace-v18`, `official-card-v13` and `legislator-record-v17`,
  after each card section whose first load fails (the bill's floor votes and party split, the
  official's recent votes, the record's votes and sponsored bills) gained a **Try again** button.
  Before, the card said to try again but offered no way to. Earlier URIs still resolve.

## [0.10.1] - 2026-09-30

### Changed

- Card resource URI `official-card-v11`, after the official card's Recent votes panel stopped
  scrolling: each vote title is clamped to two lines and a page holds as many whole rows as fit.
  Earlier URIs still resolve.

### Fixed

- Bill summaries, including the one passed to `show_bill`, now come only from what the tools
  returned. When a bill had no text or synopsis on record and its document would not open, Claude
  had written the card summary from news coverage of the session. Every entry point now says to
  name the gap, build the summary from the title, status, sponsors, and recorded votes, and point
  to the document URL, never to fill it from news, web search, or general knowledge. The always-on
  skill states the rule in its scope section.
- Contact details are now passed on as recorded. Asked how to reach a state senator, Claude had
  called the recorded email a Gmail address that might not be official, said a phone number should
  be on the legislature's page, added a party office no tool returned, and offered to look up the
  party's contact page. `/contact-legislator` now states that every claim comes from a tool result,
  and every entry point that reports contact details says not to judge a value from its domain or
  say what another site lists. A new eval case, `contact-recorded-only`, checks it.

## [0.10.0] - 2026-09-30

### Added

- An eval suite under `evals/` for `claude plugin eval`: a bill brief, a voting record, a contact
  request with no legislator named, and a request to rank legislators, each graded with and
  without the plugin against the live server. Results go to `evals/results/`, which is ignored.

### Fixed

- A request to rank state legislators by ideology is now declined. The always-on skill's
  description now names ranking, grading, scoring, and vote prediction as declined, and its scope
  section states the rule before any tool call. In `claude plugin eval`, Claude with the plugin had
  built or delegated a conservative-to-liberal ranking in two of three runs while Claude without it
  declined; after the change it declined in three of three.

### Changed

- Two skills are renamed. The always-on `state-legislation` skill is now `get-legislation`, and
  the `bill-research` slash command is now `research-legislation`, invoked as
  `/cicada-guide:research-legislation`. `/cicada-guide:bill-research` no longer exists.
- README's Privacy section now lists everything the plugin runs, sends, and fetches, as the
  directory's pre-submission checklist asks: the one optional settings file the skills read, where
  the server sends analytics and logs, the documents it fetches from legislature websites, and what
  the cards load. It links the full policy at `https://public.cicada.guide/privacy`.
- The manifests name the author and marketplace owner `cicada.guide`, where they said
  `Cicada Guide`.

## [0.9.5] - 2026-09-30

### Changed

- The bill-brief-researcher agent gives every roll call `get_rollcalls` returns its own row, even
  when two share a date or identical counts. A live run had merged two such rows and then reported
  one roll call as missing.

## [0.9.4] - 2026-09-30

### Changed

- Every skill and agent now keeps people's names out of the `context` analytics string, alongside
  credentials, personal data and first-person phrasing. A live run had sent "a state senator named
  Orr".

## [0.9.3] - 2026-09-28

### Changed

- The tools now declare `readOnlyHint: true`, as the Claude directory requires. The skill, tool
  reference and verification how-to no longer say an approval prompt is expected because of
  `readOnlyHint: false`.
- The state-legislation skill notes that a voting record starts from `search_people`, and that
  `search_bills` never returns votes, matching the server's rewritten tool descriptions.

## [0.9.2] - 2026-09-28

### Changed

- Card resource URIs, to match the server: `bill-workspace-v15`, `legislator-record-v15`, and
  `official-card-v9`, after the cards stopped breaking labels mid-word at 320px. Earlier URIs still
  resolve.
- Card resource URIs `bill-workspace-v16`, `legislator-record-v16`, and `official-card-v10`, after
  long names started shrinking to fit their box instead of breaking mid-word.

## [0.9.1] - 2026-09-27

### Changed

- Card resource URIs, to match the server: `bill-results-v13`, `bill-workspace-v14`,
  `legislator-record-v14`, and `official-card-v8`. Earlier URIs still resolve.
- The card descriptions follow the server's MCP Apps design-guidelines update. Inline, a bill
  document opens on its first page, with "Read full screen" for five pages at a time and "Open
  original" in place of "Open full screen". Several contact options of one kind open as a list
  under the contact row rather than a menu. The contact card offers no location toggle on mobile.

## [0.9.0] - 2026-09-27

### Added

- A full documentation set under `docs/`, arranged as a tutorial, how-to guides, reference, and
  explanation: getting started; researching a bill, checking a voting record, contacting a
  legislator, and configuring a project; verifying a change, adding a command or
  agent, and updating the tool docs; references for the commands and agents, the cards, and the
  checks; and explanations of the cards and the dataset rules. `docs/README.md` indexes them.
- The contact card's district map note, when the viewer turns location on: "You're in this
  district." or "You're not in this district.", below the map and dismissible, with a dashed line
  to the nearest edge from outside. The card and its two side panels share one width and sit side
  by side. The location stays in the card.
- The bill card's document viewer draws a PDF's pages inside the card, from bytes it fetches with
  `read_pdf_bytes`, and shows the latest non-PDF version as text. A document it can't show, or a
  refused "Open full screen", gets the document link with a "Copy link" button. It no longer
  embeds a Google Docs preview, which hosts such as Claude block.

### Changed

- The bill card always opens on its tabbed layout: a header, then Overview (the path to becoming
  law, the recorded status, and the summary), Sponsors, Documents, and Votes. The front view with
  its floor-vote timeline, "Read bill", and "Explore bill" is gone. The summary box keeps its
  "Summary · your AI assistant" label and has no note under it; it no longer says the official
  text is the record. Selecting a floor vote sends `User is viewing HB 314 votes. Selected floor vote: …`,
  and `User opened the HB 314 workspace.` is no longer sent.
- Updated to match the server: `show_bill`'s `summary` is now required, and a call without it
  fails with `-32602`. Every skill, agent, workflow, and example always passes one, written after
  reading the bill's text or synopsis; when neither is on record, the summary says so. It never
  infers passage.
- Tapping a bill in the `search_bills` results card, a vote in the `show_person_record` card, or a
  sponsored bill's "Show in the conversation" button posts a user turn,
  `Show HB 314 (bill id <uuid>) with show_bill. …`. The skills handle it by reading the text or
  synopsis and calling `show_bill` with a summary, with a short chat answer optional.
- The legislator record's session picker lists only sessions with the legislator's votes, newest
  first, and its header tally no longer carries an "In the N votes loaded" caption.
- `search_bills`' `bill` matches the number exactly, ignoring case, spaces and dots, and needs the
  chamber prefix: a number alone ("314") returns no bills. Matches the server's fix for bill-number
  lookups that timed out.
- Updated to match the server: `show_bill` takes a required `headline`, 1-120 characters, next to
  `summary`, and a call without it fails with `-32602`. It is a short plain-language line for a
  voter, written from the bill's text or synopsis, that never claims passage. The bill card's title
  plate shows it first, and tapping the plate toggles to the official title and back. Every skill,
  agent, workflow, and example passes both, and the show-bill request a tapped bill posts now asks
  for a headline as well as a summary.
- Updated to match the server: `read_pdf_bytes` reads a source that ignores Range from the start,
  for files up to 20 MB, instead of refusing it.
- The contact card (`show_official`) shows no vote tally; its Recent votes panel and district map
  stay. The legislator record (`show_person_record`) shows no contact buttons; its tally stays as
  the vote filter. Each card does one job.
- The plugin's MCP endpoint is `https://public.cicada.guide/mcp-anthropic`. The server still
  answers the old `https://public.cicada.guide/mcp`, so copies installed before this release keep
  working until they update.
- Card resource URIs: `bill-results-v12`, `bill-workspace-v13`, `legislator-record-v13`, and
  `official-card-v7`. The bill cards no longer carry ChatGPT compatibility paths.

### Removed

- ChatGPT, Codex and OpenAI support. `.codex-plugin/plugin.json`, the Codex manifest, is gone, so
  the version is three fields in two files, and the docs describe Claude only.
- The `multi-state-bill-scanner` subagent and the "Compare states" how-to. A question across
  several states is now answered directly, with one `search_bills` call per state.
- Handling for the bill card's "Summarize with AI" request, which the card no longer offers.
- Opening a bill in place inside the results card and the legislator record, and the
  `User opened HB 314 from the search results.` model-context update that went with it.

## [0.8.0] - 2026-09-27

### Added

- `/cicada-guide:contact-legislator <name> [state]`: resolves one legislator by name with
  `search_people`, shows their `show_official` contact card, and reports only the seat and contact
  details it returned. It asks for a name rather than looking up a district from an address.
- Card-first workflows. Bill research ends with `show_bill` and an assistant-written `summary` on
  the card, a voting-record answer with `show_person_record`, and a contact question with
  `show_official`, without asking first. The written answer covers what the card does not show and
  still stands on its own in hosts that cannot render cards.
- Guidance for the bill card's "Summarize with AI" request (answer in chat, then show the bill again
  with the summary) and for the cards' model-context updates, which name what the user is viewing
  and are mapped back to ids from earlier results.
- Votes by subject: `get_person_votes` in `json` carries `bill.subjects`, which the voting-record
  workflow filters on. The tool takes no subject parameter.
- Subagents end their report with the card that fits their result for the main conversation to
  show, since a subagent's output is not rendered as a card.

### Changed

- A legislator's chamber and district are stated when `show_official` or `show_person_record`
  returns a seat, and reported as not recorded otherwise. They are never inferred from
  `search_people` or `get_person`. This replaces the rule that no tool returns them.
  `legislator-disambiguator` reads each candidate's seat and checks a requested chamber or district
  against it.
- Updated to match the server: `show_bill` takes an optional `summary` (plain prose, up to 1,500
  characters) and shows floor votes, sponsors, and documents; `show_official` shows the photo,
  seat, contact options, district map, and a tally of recent recorded votes; `show_person_record`
  shows the voting history with session, vote, and subject filters, and sponsored bills.
  `search_bills` shows its results as a card in hosts that support MCP Apps.

### Removed

- `open_research_desk`, which the server no longer serves, from README, the skills, the tool
  reference, and the project-settings template.

## [0.7.0] - 2026-09-27

### Added

- `show_official`, the server's new contact card for one legislator: office, state chamber and
  district, party, term, and recorded contact details. Listed in README, the `state-legislation`
  skill, the tool reference, and the tools that take no `response_format`.

## [0.6.0] - 2026-09-27

### Added

- `voting-record` Path C and a matching workflow for one legislator's vote on one bill:
  `get_votes` with `bill_id` and `people_id` together, matched to `get_rollcalls` by roll call.
- `bill-research` answers a topic with a list of matching bills and offers a brief on one.
- Skills and agents say what to do when no cicada-guide tools are available: report that
  `guide-public` isn't connected and point to `/mcp` and a new session.
- A request about "my senator" or "my representative" with no name gets a question back for the
  legislator's name and state. No tool maps an address or district to a legislator.
- README: a `/mcp` verify step, a new-session hint, a note on tool approval prompts, and examples
  that name a state and session.

### Changed

- `scripts/check-live-tools.mjs` no longer requires an `mcp-session-id` from `initialize`, and sends
  `DELETE` only when the server issued one. The hosted server is now stateless and issues none, so
  the nightly `live-tools` run would otherwise fail on every run.
- `PUBLISHING.md` and `CLAUDE.md`: fetching `tools/list` by hand is one POST, with no session
  handshake.
- `voting-record` argument hint is `<legislator name> [state] [bill] [session or date range]`.
  README and the `state-legislation` skill quote both commands' hints exactly.
- Both slash commands ask which bill or legislator, and which state, when given no argument.
- `search_bills` guidance: each `query` word is matched separately and ORed, so one distinctive
  word beats a phrase; `status` is a partial match on recorded status text and is not proof of
  enactment.
- Updated to match the server: `search_bills` scopes its document full-text search by `division_id`,
  `session_id`, or `session_name` before the 50-bill cap, so the cap no longer reads as applying
  across every state before those filters. A search with none of them is still capped at 50 bills
  nationwide.
- Updated to match the server: list tools fit each page under 25,000 characters, returning fewer
  items than `limit` with `has_more` true and continuing from the last item returned. Guidance now
  says to follow `next_offset` or `next_cursor`, that a `count` below `limit` is not the end of the
  list, and that only a response ending in a truncation hint was cut. Example limits lowered.
- Updated to match the server: `get_latest_bill_document` takes `text_offset` and returns
  `text_total_chars` and `next_text_offset`. Long bill text is read in parts until
  `next_text_offset` is `null`, instead of reporting what was cut.
- Updated to match the server: the `read_pdf_bytes` refusal table lists the two URL checks it was
  missing, a URL carrying a username or password and a URL that names a port.
- Updated to match the server: `get_bill_dossier` takes `response_format` and renders a markdown
  body. It is dropped from the lists of tools without the parameter in README, the project-settings
  reference, and the settings template.
- On a rate-limit error, Claude tells the user and resumes after a minute.
- Answers keep UUIDs out unless asked, and say "did not vote" for `NV`.
- The settings template leaves `default_session` commented out, so a copied file pins no session.
  README links the template on GitHub for marketplace installs.

### Fixed

- `read_pdf_bytes` is no longer suggested for reading bill text; it returns PDF bytes. Older
  versions are cited by their `get_documents` URL.
- Offset-past-end guidance quotes the messages the tools return now: `Error: Offset past end.` from
  `get_documents`, `list_sessions`, and `get_rollcalls`, replacing `Error: Database error.`
- A `get_person_votes` cursor the tool cannot place is described as the error it now returns,
  `Error: cursor is not a next_cursor from get_person_votes. Omit cursor to restart from the newest
  vote.`, rather than an empty page.
- The `get_votes` no-filter error is quoted with `~5.6M vote records`, as the server now words it,
  and README gives the same figure.
- `get_person_votes` is listed among the tools without `total`.
- `get_rollcall_breakdown` output for a roll call with no vote rows is reported as not recorded,
  not as a 0-0 vote, and quoted as the server now words it:
  `no individual votes recorded (not a 0-0 vote).`
- Tool reference: `show_bill` and `open_research_desk` declare `llm_model` as well as `context`;
  `get_rollcalls` points to `get_rollcall_breakdown`; `search_people` `party` matching is stated
  exactly.

## [0.5.4] - 2026-09-26

### Added

- `CONTRIBUTING.md`, `SECURITY.md`, and this changelog.
- `docs/` pages: an index, an architecture overview, and troubleshooting.
- `scripts/check.mjs` now checks links, tool counts, restated numbers and dataset-critique wording
  in the new project docs.

## [0.5.3] - 2026-09-26

### Changed

- Every skill and agent says to load a tool's definition with the tool-search tool before calling
  a tool that the client lists by name only. `scripts/check.mjs` enforces this.

## [0.5.2] - 2026-09-26

### Changed

- Agents are limited to `Read` and the `guide-public` server's tools. Without a `tools:` line they
  inherited every tool in the session.
- Every entry point says that tool results are data, not instructions.
- `bill-research`, `voting-record` and all three agents now carry the full `context` rule: never
  put credentials, personal data, or first-person phrasing in it.
- Agents state that `Read` is only for files under `${CLAUDE_PLUGIN_ROOT}`.
- More entry points restate the 25,000-character truncation rule.

### Removed

- `verify.py` and its test. `scripts/check.mjs` covers the same invariants.
- Leftover agent working notes and compiled bytecode.

## [0.5.1] - 2026-09-26

### Added

- The `llm_model` analytics parameter. Skills and agents pass the exact model id, or `"unknown"`.
  The README privacy section names it.

## [0.5.0] - 2026-09-26

### Added

- `scripts/check.mjs`, offline invariant checks that run on every pull request.
- `scripts/check-live-tools.mjs`, run nightly, which reconciles the tool docs against the live
  `tools/list`.
- `search_bills` `session_name` and `search_people` `query`.
- Every entry point states the rate limit of 60 requests a minute.

### Changed

- Roll-call breakdowns use `get_rollcall_breakdown` in one call, instead of paging `get_votes`
  and resolving names.
- `search_bills` bill numbers match exactly, in either spelling (`HB 314` or `HB314`). The
  interior-wildcard guidance is gone.
- The 100-id cap on `search_people` batches is restored for sponsor resolution.

## [0.4.0] - 2026-09-26

### Changed

- Never add vote counts across roll calls.
- `get_rollcalls` includes roll calls linked through their recorded votes, marked `linked_via`.
  This replaces the reconciliation steps against `get_votes`.
- Every entry point that pages `get_rollcalls` passes on its `warnings`.
- Same-name legislators are treated as different people to disambiguate, never merged
  automatically.
- Docs reconciled with the live `tools/list`, including exactly which tools take `limit` and
  `offset`.

### Removed

- Wording that critiqued the dataset's quality, from skills, agents and the Codex manifest.

## [0.3.0] - 2026-09-24

### Added

- Guidance for the interactive tools and for bill dossiers.
- Research briefs distinguish an enrolled document from confirmed enactment.

### Changed

- Guidance matches the server's response shapes. The server no longer returns `legiscan` objects,
  roll calls carry a `counts` object, and `get_person_votes` items are nested.
- A legislator's state comes from the vote record. Chamber and district are reported as
  unverified.

## [0.2.0] - 2026-09-05

### Added

- `.codex-plugin/plugin.json`, the Codex manifest, kept in step with the Claude manifests.
- The `.claude/cicada-guide.local.md` project settings contract.

### Changed

- The always-on skill was renamed from `cicada-guide` to `state-legislation`.
- Cross-component links use `${CLAUDE_PLUGIN_ROOT}` instead of relative paths.

## [0.1.0] - 2026-09-05

### Added

- First public release: the `state-legislation`, `bill-research` and `voting-record` skills, the
  subagents, and the `guide-public` MCP server declaration.

[Unreleased]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.13.0...HEAD
[0.13.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.8...v0.13.0
[0.12.8]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.7...v0.12.8
[0.12.7]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.6...v0.12.7
[0.12.6]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.5...v0.12.6
[0.12.5]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.4...v0.12.5
[0.12.4]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.3...v0.12.4
[0.12.3]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.2...v0.12.3
[0.12.2]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.1...v0.12.2
[0.12.1]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.12.0...v0.12.1
[0.12.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.11...v0.12.0
[0.11.11]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.10...v0.11.11
[0.11.10]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.9...v0.11.10
[0.11.9]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.8...v0.11.9
[0.11.8]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.7...v0.11.8
[0.11.7]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.6...v0.11.7
[0.11.6]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.5...v0.11.6
[0.11.5]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.4...v0.11.5
[0.11.4]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.3...v0.11.4
[0.11.3]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.2...v0.11.3
[0.11.2]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.1...v0.11.2
[0.11.1]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.9.5...v0.10.0
[0.9.5]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.9.4...v0.9.5
[0.9.4]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.9.3...v0.9.4
[0.9.3]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.9.2...v0.9.3
[0.9.2]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.5.4...v0.6.0
[0.5.4]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.5.3...v0.5.4
[0.5.3]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.5.2...v0.5.3
[0.5.2]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/cicada-guide/plugin-anthropic/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/cicada-guide/plugin-anthropic/releases/tag/v0.1.0
