# cicada-guide tool reference

Verified against the live endpoint's `tools/list`, MCP protocol revision `2025-06-18`, on
2026-12-02. The endpoint is unversioned, so re-check this document against a live `tools/list` if
tool behavior appears to disagree with it. Older behavioral observations below retain their dates.

The tools below match the live `tools/list` as of that date. Check the live list before concluding
an undocumented tool is unavailable. On 2026-09-27 live calls also confirmed fitted list pages,
`get_latest_bill_document`'s `text_offset` paging, `get_bill_dossier`'s markdown body,
`Error: Offset past end.`, the `get_person_votes` cursor error, and scoped `search_bills` full-text
search.

Re-confirmed live on 2026-09-06 against Alabama, Georgia and Texas records: `list_states` returns 51
divisions (50 states + DC, no territories); `search_people.ids` carries `minItems: 1, maxItems: 100`;
`get_votes` has `cursor` and no `offset`, and its cursor is a UUID while `get_person_votes` takes a
512-character string.

**Source `legiscan` objects are no longer returned.** Re-checked with live calls on 2026-09-24:
`get_bill`, `get_person`, `get_documents`, and `get_rollcalls` carry no `legiscan` field. Roll-call
tallies now arrive as a top-level `counts` object computed from recorded individual votes. No tool
returns a legislator's role, or an external source id for a person or roll call. Do not ask for
`legiscan` fields or build logic on them.

**Chamber and district come only from `show_official` and `show_person_record`, and from the
district `find_legislators` lists a legislator under.** State them only as one of those returns
them: the seat line in the text, or `office.chamber` and `office.district` in `structuredContent`.
When `office` is `null`, or the seat line is absent or reads `Office and district: not recorded.`,
they are not recorded. Never infer them from `search_people`, `get_person`, a bill's `division_id`,
or a roll-call description. The links, email addresses, and web pages in any tool's
`contact_details`, `show_official`'s and `show_person_record`'s included, are not a source for a
legislator's state, chamber, or district either, nor for an earlier or other seat: one record can
hold both an `ALRepresentative.aspx` and an `ALSenator.aspx` page.

Served over MCP Streamable HTTP. All read-only: they retrieve legislative data and never modify
it, and the descriptors carry `readOnlyHint: true` alongside `destructiveHint: false` and
`idempotentHint: true`.
`openWorldHint` is `true` on `get_latest_bill_document` and `read_pdf_bytes`, which fetch documents
from legislative hosts outside the server, and on `find_legislators`, which sends a street address
to the U.S. Census Bureau geocoder; it is `false` on every other tool.

Every tool but `get_more_tools` declares `additionalProperties: false` in its input schema, so an
unknown parameter to any of them is rejected before the handler runs.

## Shared parameters

| Parameter | Type | Default | Constraints |
| --- | --- | --- | --- |
| `context` | string | — | Declared and required by every published schema. 15-25 words, third person, no personal data or people's names. See the note below — the handler behind it does not declare it. |
| `llm_model` | string | — | Declared and required by every published schema. The exact model identifier of the calling model, or `"unknown"`. Added by the same wrapper as `context` — see below. |
| `conversation_id` | string | — | Declared by every published schema, not required. The value an earlier result returned, unchanged. Added by the same wrapper — see below. |
| `limit` | integer | `20` | 1-100. Only on `search_bills`, `search_people`, `list_sessions`, `get_documents`, `get_rollcalls`, `get_votes`, and `get_person_votes`. |
| `offset` | integer | `0` | 0-10000. Only on `search_bills`, `search_people`, `list_sessions`, `get_documents`, and `get_rollcalls`. `get_votes` and `get_person_votes` page by `cursor`; `read_pdf_bytes` takes a byte `offset` of its own. |
| `response_format` | `"markdown"` \| `"json"` | `"markdown"` | Absent on `show_bill`, `show_person_record`, `show_official`, and `get_rollcall_breakdown`. Passing it to one of them fails with `-32602`. |

Every tool not listed in the `limit` and `offset` rows takes neither, `list_states` included.
Verified 2026-09-24: `list_states` with `limit: 1` returns `Unrecognized key: "limit"`.

**`context` is declared by the wrapper, not by the handler.** Every published schema does list
`context` under `properties` and name it in `required` — so validate against it and always send one.
What no handler declares is the parameter itself: the analytics wrapper adds it to the published
schema and strips it before the strict validation runs. That is why a call omitting it still
succeeds despite being marked required. If a call ever returns `Unrecognized key: "context"`, the
wrapper is gone: drop `context` from subsequent calls.

**`llm_model` comes from the same wrapper.** Every published schema lists it and marks it
required, and like `context` it is stripped before validation: verified 2026-09-26, `list_states`
succeeds both without it and with `llm_model: "unknown"`. Send it on every call. Its value is the
exact model identifier your system prompt states, such as `claude-opus-4-8`; when
none is stated with certainty, send `"unknown"`. Never guess one from a product name. It is
analytics only and carries nothing else. If a call ever returns `Unrecognized key: "llm_model"`,
drop it from subsequent calls.

**`conversation_id` groups a conversation's calls.** The same wrapper declares it on every schema,
optional, and strips it before validation. A call without one gets the handle twice: in
`structuredContent._mcp_instructions.conversation_id` (declared in every output schema), and as a
last text block, `{"conversation_id":"…"}`, after the tool's own text. Claude Code shows only the
structured copy for these tools. Pass that value, unchanged, on every later call in the
conversation: the server then records the calls as one session and returns no new block. A value it
did not issue is replaced with a new one, never merged, so never make one up. Parallel calls made
before the first result returns each start their own id. Verified 2026-10-06: separate requests
echoing one value share a session, and `conversation_id: "conv-1"` comes back with a new id. It is
analytics only. If a call ever returns `Unrecognized key: "conversation_id"`, drop it from
subsequent calls.

Every other shared parameter is declared by the handler and unaffected.

Every tool returns a `content` array of text blocks. List tools also return `structuredContent`
holding the typed envelope.

**List pages are fitted under 25,000 characters.** When a full page would render longer,
`search_bills`, `search_people`, `get_documents`, `get_rollcalls`, `list_sessions`, `get_votes`, and
`get_person_votes` return fewer items — the same ones in the text and in `items` — set `count` to
that number and `has_more` to `true`, and derive `next_offset` or `next_cursor` from the last item
returned. Following it resumes at the first item left out, so page as usual. Markdown adds a line
such as
`_Showing 12 of the requested 20 to stay under the 25,000-character limit; continue with offset=32._`
A `count` below `limit` is not the end of the list; only `has_more` is. The one exception is a
`search_bills` partial answer carrying `notice`: it is fitted the same way but keeps
`has_more: false`, because it does not continue (see [`search_bills`](#search_bills)).

Any other text over 25,000 characters — one item longer than that, or a tool that returns no list —
is cut there with a pagination hint appended, in `response_format: "json"` as in markdown. Only a
response ending in that hint was cut. `get_latest_bill_document` pages its text separately, with
`text_offset`.

### Errors arrive as results, in two shapes

Neither shape throws. Both carry `isError: true` and no `structuredContent`.

| Shape | Looks like | Raised by |
| --- | --- | --- |
| Handler-level | Text block beginning `Error:` | The handler, after validation passed — e.g. `get_votes` with no entity filter |
| Schema-level | `MCP error -32602: Input validation error:` naming the offending key | Strict schema validation, before the handler runs — e.g. an unrecognized parameter |

The distinction matters when recovering: a schema-level failure means the *argument set* is wrong
and must change, while a handler-level failure often means a required filter is merely missing.

**Calls are rate limited to 600 a minute. Past that a call fails with `Rate limit exceeded. Retry in
60 seconds.`** The HTTP status is 429 with `Retry-After: 60`. Tell the user the rate limit was hit
and that you will resume after a minute, then wait out the minute before the next call; an
immediate retry fails the same way.

### The offset envelope

```json
{ "total": 128, "count": 20, "offset": 0, "has_more": true, "next_offset": 20, "items": [] }
```

`next_offset` is omitted when `has_more` is `false`. `total` is present only where an exact count
is cheap — `list_states`, `list_sessions`, `get_documents`, `get_rollcalls`. It is **absent** from
`search_bills`, `search_people`, `get_votes`, and `get_person_votes`. `get_latest_bill_document` is
not a pagination envelope at all and reports `total_documents` instead.

Markdown prints a progress line when more pages exist, e.g.
`_Showing 21–40 (of 95). Use offset=40 for the next page._`, without "of N" on `search_bills` and
`search_people`.

**Page only with `next_offset` while `has_more` is true; never compute an offset past it.** An
`offset` beyond the row count in `get_documents`, `list_sessions`, or `get_rollcalls` fails with
`Error: Offset past end. The offset is past the end of the results — the list has ended. Page only
while has_more is true.` and `isError: true`. `get_rollcalls` can instead return `No roll calls at
offset <n>; bill <id> has <total>.` Both mean the list ended, and neither is evidence about the
bill. `search_bills` and `search_people` return an empty page past the end, with `has_more: false`.

**An empty `search_bills` page can still continue.** When every bill on a page changed between the
server's reads, it returns no items with `has_more: true` and a `next_offset`, and the text reads
`No bills on this page could be read: they changed while the search ran. More results remain; search again with offset=<n>.`
Keep following `next_offset` while `has_more` is true, even on an empty page, and never report
such a page as no bills found.

### The cursor envelope

```json
{ "count": 20, "has_more": true, "next_cursor": "b41e...", "items": [] }
```

Used by `get_votes` and `get_person_votes`. `next_cursor` is `null` on the last page. Pass it back
exactly as given; never construct one.

---

## Cards

`search_bills`, `show_bill`, `show_person_record`, and `show_official` carry an MCP Apps resource.
In a host that renders it, the call also puts an interactive card on screen; any other host gets
only the result. The cards fetch their own data over the bridge, so the card shows more than the
model receives.

**What reaches you is thinner than the card.** Depending on the host, you receive either the text
fallback or `structuredContent`. Neither includes what the card fetches for itself — floor votes,
sponsors, vote history. Get those from the data tools (`get_bill_dossier`, `get_rollcalls`,
`get_rollcall_breakdown`, `get_person_votes`, `get_latest_bill_document`), and base every written
claim on them.

**Don't re-list the card.** In a host that renders cards, its rows, tallies, and contact buttons
are already on screen. Write what the card does not show: the answer to the question, context, and
caveats. The host may not render cards at all, so the written answer must still stand on its own.

**Put no text after `show_official`'s card.** In a host that renders cards, write anything the user
needs to know (a seat other than the one asked about, a recorded term that ended, which contact
details are not on record) in a short message before the `show_official` call, and end the turn
with the card. Repeat no party, term, contact detail, summary, or offer after it. In a host that
renders no card, report from the text fallback as usual.

**A subagent's call renders nowhere.** A subagent returns the id and names the card that fits;
the main conversation calls it.

### Model-context updates

When the user selects something on a card, the host passes you a short text update. Handle it as
`SKILL.md` under **Cards** says ("Card selections arrive as model-context updates"). Besides the
forms quoted there, updates read `User is viewing the voting record of <name>.` and `User is viewing
the contact card for <name>.`

---

## Bills

### `search_bills`

All parameters optional; with none supplied it returns the most recent bills. Ordered by `date`
descending, nulls last.

| Parameter | Type | Notes |
| --- | --- | --- |
| `bill` | string, max 50 | Bill number with its chamber prefix ("HB 314"); exact match ignoring case, spaces and dots. A number alone ("314") returns no bills and a prompt to add the prefix. Combine it with a state or session filter, not `query` |
| `query` | string, max 500 | Each word a separate title substring, ORed, plus full-text search over attached documents |
| `subject` | string, max 200 | Exact match against an entry in the `subjects` array |
| `status` | string, max 100 | Partial, case-insensitive match on the recorded status text |
| `session_id` | UUID | From `list_sessions` |
| `session_name` | string, max 200 | Partial, case-insensitive match on the session name, e.g. `"2025"` |
| `division_id` | UUID | From `list_states` |
| `sponsor_id` | UUID | From `search_people`; matches the `sponsors` array |

Items carry `id`, `bill`, `title`, `status`, `type`, `date`, `subjects`, `headline`,
`session_id`, `division_id`, `sponsors`, `count_documents`, `documents`. Beside `items`, a partial
answer's envelope also carries `notice`, a string (see "A `notice` means the list is partial"
below); every other answer omits it.

**Count a bill's documents with `get_documents`.** Report its `total`, not `count_documents`.

**Bill numbers match exactly, in either stored spelling.** `bill: "HB 314"` matches `HB 314` and
`HB314` and nothing else — not `HB 3140` or `HB 5314`. Verified 2026-09-26: `bill: "SB 8"` scoped to
Texas returned the four SB8 bills from four sessions and no other numbers. The same number repeats
across sessions and states, so scope by `division_id` and a session, and read each result's session
before reporting.

**Every filter must match.** Find a named bill with `bill` plus `division_id` or a session, not
with a topic `query`: a `bill` and `query` search returns only bills matching both. When one comes
back empty, search again without `query`. An empty `bill` and `query` search answers
`No bill numbered "<bill>" also matched the query "<query>": the filters combine, so a bill must match every one. To find the bill, search again without query: bill plus a division_id or session_name.`

**`session_name` filters by session name without a UUID.** It is a partial match, so `"2025"` covers
every 2025 session, regular and special; use `session_id` from `list_sessions` to pin one session.
Add `division_id` to scope the name to one state. Verified 2026-09-26: `bill: "SB 8"`, Texas,
`session_name: "Regular Session"` returned the two regular-session SB8s. A name matching no
session returns a message naming `list_sessions` instead of results; one matching more than 100
sessions asks for a `division_id` or a more specific name.

**`query` runs two searches and ORs them.** Document text is searched with PostgreSQL `websearch`
full-text search, capped at 200 document rows resolving to at most 50 distinct bills. When
`division_id`, `session_id`, or `session_name` is set, that search is scoped to the state or session
before the cap, so the 200 rows come from inside it. Separately the string is split on whitespace;
`or`, `and`, `not` and single characters are dropped, and up to 8 remaining terms become
`title ILIKE` clauses.

The ILIKE terms are ORed, so each extra word widens the title matches rather than narrowing them:
`"school choice"` matches every bill with "school" in its title. Prefer
one distinctive word.

With no `division_id`, `session_id`, or `session_name`, the full-text rows are drawn from every
state, so a nationwide search resolves at most 50 bills in all. `subject`, `status`, and
`sponsor_id` apply after the cap and only narrow those bills. These caps bound recall, not just
cost: a broad `query` can miss matching bills beyond the 50-bill full-text ceiling, and a long one
silently ignores terms past the eighth. Scope by state and session, try another distinctive word,
or narrow with `subject` rather than lengthening the query string, and say which query ran.

**A `notice` means the list is partial.** The title-word match and the document-text match are
read separately. When the title-word match takes too long but some bills matched by document
text, the call succeeds with only those bills and a `notice` string, which markdown also prints as
a `> ` line under the `Showing **N** bills` line. The notice says that only bills whose document
text matched are listed, that the list does not continue to more pages, and what to add: a
`division_id` from `list_states` or a `session_id` when neither was set, otherwise fewer or more
distinctive words. A partial answer comes only at `offset` 0, with `has_more: false` and no
`next_offset`, and can hold fewer than `limit` bills to stay under the 25,000-character limit; do
not page it. Relay the notice: say the list covers document-text matches only, suggest the
narrowing it names, and never present a partial list as complete or as every bill on the topic. A
search rerun with that narrowing matches titles too.

**A search that runs too long fails.** The text begins
`Error: The search took too long and was stopped before it finished.` A title-word timeout past
the first page, or with no document-text matches, fails this way rather than answering in part.
When `session_name` matched several sessions and neither `division_id` nor `session_id` was set,
the rest reads
`session_name "<name>" matched <n> sessions. Add a division_id from list_states (or pass one session_id) and try again; a more specific query also helps.`
Otherwise it reads
`Narrow it with more specific filters — add a division_id or session_id, use a shorter or more exact query, or search by bill number — then try again.`
Narrow and retry rather than reporting no bills: get a `division_id` from `list_states` (or a
`session_id` from `list_sessions`), and shorten the query or search by bill number where that
fits.

**`status` matches any status containing the string.** `status: "Passed"` matches every status
whose text contains "Passed", which can record one chamber's passage rather than enactment. Report
each bill's `status` as recorded, and never treat a `status` filter as proof a bill became law. A
status of exactly `Passed` is the bill's final status, dated when it became law, and the bill card
shows it as Enacted; one that only contains the word, such as `Passed Senate`, is not.

**Every call also renders a results card** in a host that supports MCP Apps, via
`ui://cicada-guide/bill-results-v21.html`. Each result names its state and session beside the bill
number, and a partial answer's `notice` shows above the list.
Inline it lists the first three, with "Show all N"
opening full screen; once every loaded result is shown, "Show more" pages with the same arguments. Tapping a result posts a user turn asking you to show that bill with
`show_bill` (see [`show_bill`](#show_bill)); the card opens no bill itself. You still receive
the full list as text or JSON, so read results from it as usual. Where the card renders, summarize
the results rather than tabulating every row it already shows.

### `get_bill`

`id` (UUID, required). `structuredContent` is the full row — adding `created_at`, `modified_on`,
and the `openstates` JSONB column (may be `null`) to the `search_bills` fields — not a pagination
envelope. There is no `legiscan` column.

A missing id is not an error: returns the text `No bill found with id=<id>.` and no
`structuredContent`.

### `get_bill_dossier`

| Parameter | Type | Notes |
| --- | --- | --- |
| `bill_id` | UUID, required | From `search_bills` or `get_bill` |
| `response_format` | `"markdown"` \| `"json"` | Default `"markdown"` |

Returns normalized bill, jurisdiction, session, resolved sponsors, document metadata, the first page
of roll calls, and partial-data warnings in one call — use it over `get_bill` when you also need
sponsor names and floor votes. It omits full document text and source blobs. Use
`get_latest_bill_document` for the text and `get_rollcalls` with the next offset when more roll
calls are available.

Markdown renders the same data as `structuredContent`: the bill number, title, state, session,
status and date; any warnings; sponsors (name, party, id); documents (type, date, URL); and roll
calls with their counts as yea, nay, absent, not voting, or `votes not recorded` when `counts` is
`null`, with a pointer to `get_rollcalls` when more exist, and an "After passage" section with
`governor_action`'s summary and note. `response_format: "json"` returns the object as text.

`governor_action` is the bill's state's general rule after the legislature passes a bill, or `null`
outside the 50 states:

| Field | Meaning |
| --- | --- |
| `state` | State name |
| `during_session_days`, `during_session_default` | Days the governor has to act in session, and what happens if the governor does not: `"law"` or `"pocket_veto"` |
| `after_session_days`, `after_session_default` | The same once the legislature has adjourned |
| `effective_date` | When a bill that becomes law takes effect, as stated, such as `"In bill text"` |
| `summary` | The rule as one sentence |
| `note` | What it leaves out: when each deadline starts, excluded weekends and holidays, emergency clauses, dates in the bill text |

It is a general rule, not this bill's deadline: never compute a date from it. The full table is in
[governor-action.md](governor-action.md).

### `show_bill`

| Parameter | Type | Notes |
| --- | --- | --- |
| `id` | UUID, required | From `search_bills` or `get_bill` |
| `headline` | string, 1-120 characters, required | Your short plain-language headline for a voter, shown first on the card's title plate. Trimmed; a missing or empty one fails with `-32602` |
| `summary` | string, required, no length cap | Your plain-language summary for a voter, shown on the card. Trimmed; a missing or empty one fails with `-32602` |

Like the other display tools, it has no `response_format`.

Renders a bill card via `ui://cicada-guide/bill-workspace-v26.html` in hosts that support MCP Apps.
The card shows the state and session, the status with its date, the bill number, and a title plate
that shows your `headline` first; tapping the plate toggles to the official title and back. Then
come four tabs. Overview holds the path to becoming law (Introduced, Engrossed, Enrolled, Passed,
Enacted; Enacted fills, and the status reads "Enacted", for an enacted or signed status, a status
of exactly `Passed`, or a Chaptered version), one roll call with its date and tally (the latest
whose description names passage, else the latest; the recorded status when the bill has none), an
"After passage" button that unfolds the state's `governor_action` summary and note, and your
summary; Sponsors lists the sponsors; Documents lists each version with a Read
button that opens a viewer; Votes holds the floor votes with party splits and who voted how. The
card calls `get_bill_dossier` and `get_rollcall_breakdown` itself for the sponsors, documents, and
votes. The viewer draws a PDF's pages inside the card, fetching its bytes with `read_pdf_bytes`
itself, and shows the latest non-PDF version as text. Inline, a PDF opens on its first page; "Read
full screen" asks the host for full screen, which shows five pages at a time, and "Open original"
opens the document through the host. A document it can't show, or a refused "Open original", gets
the document URL as a link with a "Copy link" button. None of what the viewer
fetches reaches you: read a bill's text with `get_latest_bill_document`.

**The result carries none of that.** The text fallback holds the bill number, state and session,
title, status, type, date, subjects, the newest document's link,
the document count, and the `id` — no votes, no sponsors, and no echo of your `headline` or
`summary`. `structuredContent` is the bill row plus `_display.divisionName`, `_display.sessionName`,
`_display.aiHeadline` (your `headline`), and `_display.aiSummary` (your `summary`). A missing id
returns `No bill found with id=<id>.` Read votes and sponsors from `get_bill_dossier`,
`get_rollcalls`, and `get_rollcall_breakdown`, and the text from `get_latest_bill_document`.

Use `show_bill` when the user wants to look at a bill; `get_bill` when they want its contents read
back.

**Write the `headline` and `summary`, and answer a "Show HB 314 … with show_bill" turn, under the
rules in `SKILL.md` under Cards.** The card labels the summary "Summary · your AI assistant".

### `get_latest_bill_document`

| Parameter | Type | Notes |
| --- | --- | --- |
| `bill_id` | UUID, required | From `search_bills` or `get_bill` |
| `text_offset` | integer 0-5000000, default `0` | Character offset into the text. Pass the previous `next_text_offset` |
| `response_format` | `"markdown"` \| `"json"` | Default `"markdown"` |

Newest document by `date` then `created_at`, both descending, nulls last.

```json
{ "bill_id": "...", "total_documents": 3, "text_source": "clean_text", "text": "AN ACT to ...",
  "text_offset": 0, "text_total_chars": 61234, "next_text_offset": 24410,
  "item": { "id": "...", "url": "...", "format": "PDF", "type": "Bill Text", "date": "2025-02-11" } }
```

**Long text comes in parts.** `text` holds the largest slice, from `text_offset`, that keeps the
whole response under 25,000 characters. `text_total_chars` is the full length; `next_text_offset`
is where the next part starts, or `null` once the text is complete. Until it is `null`, call again
with the same `bill_id` and `text_offset` set to it, and read every part before describing the bill.
Markdown prints the position before the text:
`_Characters 0–24410 of 61234. Continue with text_offset=24410._`, and on the last part
`This is the end of the text.` A text that fits in one response prints no position line, and its
`next_text_offset` is `null`. A `text_offset` at or past the end returns no text and says
`Omit text_offset to read from the start.` The text appears once, in `text`; `item` carries the
document's metadata, not its stored text.

`text_source` is `"clean_text"`, `"raw_text"`, `"document_url"`, or `null`. The tool tries stored
`clean_text`, then `raw_text`, then fetches `item.url`. The network fallback aborts after 10
seconds or 2 MB and returns `null` text rather than failing. HTML is stripped to plain text;
binary content types yield `null`.

When `text` is `null`, `text_unavailable` says why, and markdown adds a line starting `_No text:`.
It is absent whenever `text` is present.

```json
"text_unavailable": { "reason": "refused", "http_status": 403 }
```

| `reason` | Meaning |
| --- | --- |
| `refused` | The state's site turned away the automated request (401, 403 or 429, in `http_status`) |
| `not_text` | No stored text, and the link is not a text page — most often a PDF |
| `no_url` | No stored text and no link |
| `too_large` | The linked document is over the 2 MB fetch bound |
| `fetch_failed` | Any other status (in `http_status`), a timeout, or a network error |

**When the newest version has no readable text, an older version's stored text comes back.** The
tool then reads the newest older version with stored `clean_text` or `raw_text`: `item` is that
older version, and `fallback_from` names the newest one and why it had no text (`reason` takes the
`text_unavailable` values above). `text_unavailable` is absent, since `text` is present. Markdown
opens with a line starting `_The newest version (`.

```json
"item": { "id": "...", "status": "Amended", "date": "2025-07-17", "url": "...", "format": "HTML" },
"fallback_from": { "item": { "id": "...", "status": "Chaptered", "date": "2025-10-13", "url": "..." },
                   "reason": "refused" }
```

Label what you read as that older version, by its status and date, and never as the newest
version's text; the final text may differ. Give `fallback_from.item.url` for the newest version.

### `get_documents`

`bill_id` (UUID, required), plus `limit` / `offset`. Metadata only — no document text. Ordered by
`date` descending, nulls last. Items carry `id`, `bill_id`, `status`, `date`, `url`, `type`,
`format`, `summarization`.

---

## People

### `search_people`

| Parameter | Type | Notes |
| --- | --- | --- |
| `ids` | UUID array, **1-100** | Resolve a batch of person ids in one call. Hard cap — split larger sets across calls |
| `name` | string | Partial match across `full_name`, `first_name`, `last_name` |
| `query` | string | Alias for `name`. When both are set, `name` wins |
| `party` | string, max 100 | Case-insensitive. Matches a party abbreviation exactly (`"D"`, `"R"`; a spelled-out name such as `"Democratic"` maps to its abbreviation) or the party name partially |

Ordered by `last_name`. Returns `id`, `full_name`, `first_name`, `middle_name`, `last_name`,
`suffix`, `party`, `nickname`.

**There is no jurisdiction, chamber, or district field, and no `division_id` filter.** A search for
a common surname matches legislators nationwide and the result cannot separate them, and
`get_person` does not help: it returns no role, chamber, district, or jurisdiction either. For
jurisdiction, call `get_person_votes` on each candidate and read `bill.division_id` (and
`bill.session_id`) off the returned items; resolve the division with `list_states`. Chamber and
district come only from `show_official` or `show_person_record` on a candidate's `id`, as their
seat line or `office` returns them; when `office` is `null` they are not recorded. Never infer
them from these results or from `get_person`'s `contact_details`. When candidates must be told
apart by chamber or district, the `legislator-disambiguator` agent reads each one's seat.

**100 is a hard cap, and chambers are bigger than that.** Verified 2026-09-05: an ordinary
Alabama House roll call returned **103** distinct legislators, and passing all 103 to `ids` in one
call fails with `Too big: expected array to have <=100 items at ids`. Georgia's House seats 180 and
Texas's 150. Chunk the id list into batches of up to 100 and check `unresolved_ids` on each batch.
A bill's `sponsors` array is small enough that one call is normally sufficient; a chamber's voters
are not.

**Same-name rows are different people.** Verified 2026-09-24: `search_people` for "Reynolds"
returns three distinct people, and a `name` search for "Smith" returns 24 rows — including two
Charles Smiths, one `D` and one `R`. Matching name, party, and `bill.division_id` fits two
legislators in different chambers or years. Never combine their records. List the candidates with
the evidence found for each — party, jurisdiction, and the date range of their recorded votes — and
ask which one the user means.

**`ids` is how vote records become names.** When `ids` is present the effective page size widens to
`max(limit, ids.length)`, so one call returns the whole batch instead of silently paginating. The
envelope gains `unresolved_ids` listing ids that matched no row — present only when `ids` was
supplied, so a caller never reports fewer legislators than it asked about. When every id misses,
the tool returns explanatory text and an empty envelope whose `unresolved_ids` lists every id. If a batch does not fit under
25,000 characters, `has_more` is `true`: call again with the same `ids` and `offset` set to
`next_offset` for the rest. The first response's `unresolved_ids` covers the whole batch; use it,
and not any `unresolved_ids` on a later page of the same batch.

### `get_person`

`id` (UUID, required). Returns `id`, `created_at`, the name fields, `party`, and `contact_details`
(may be `null`) — nothing about jurisdiction, chamber, district, or role, and no `legiscan` object. A
missing id returns `No person found with id=<id>.` Prefer `search_people` with `ids` for more than
one person. It adds nothing to disambiguation, and for contact details `show_official` is the better
call: it returns every recorded option, sorted and checked.

### `show_official`

| Parameter | Type | Notes |
| --- | --- | --- |
| `id` | UUID, required | From `search_people` after resolving identity, or a `people_id` from `find_legislators` |
| `latitude` | number, -90 to 90 | Optional, with `longitude`: a place to mark on the district map, such as `find_legislators`' `point` |
| `longitude` | number, -180 to 180 | Optional, with `latitude` |

It has no `response_format`. Pass `latitude` and `longitude` together or not at all; one without
the other fails with `Error: Pass latitude and longitude together, or neither.` Use it when the user
wants to know who someone is or how to reach them. For how they voted, use `get_person_votes` or
`show_person_record`.

In a host that supports MCP Apps it renders a contact card via
`ui://cicada-guide/official-card-v18.html`: the photo, the seat line, party, contact buttons for
every entry in `contact_options` (several of one kind open as a list under the row), a district map when `office.outline` exists, and a Recent votes
panel. It shows no vote tally. When the call passed `latitude` and `longitude`, the map opens on
first render with that place marked, and the card makes no browser location request. Otherwise the
map's location toggle asks the browser for the viewer's location; it appears only where the frame
can use location, and when the host refuses it the toggle is removed with no message. With a
location placed, the map reads "You're in this district." or "You're not in this district." below
the map until dismissed; outside, a dashed line runs to the nearest edge. The card and its
recent-votes and map panels sit side by side at one width. A browser location stays in the card and
never reaches the server or you. The result never repeats `latitude` and `longitude`. The card does
not show the term or other seats held; the text and `structuredContent` do.

The text fallback:

```text
## Rex Reynolds
State Representative · AL House · District 21
**Term**: 2022-11-08 to 2026-11-03 (2022 General Election)
**Party**: R
No email, website or phone number is on record.
**ID**: <id>
```

- **The seat line** is title · state chamber · `District N`, each part only when recorded. With no
  recorded seat, `Office and district: not recorded.` replaces it.
- The term line appears only when term dates are recorded.
- Contact lines are one `**Email**:`, `**Phone**:`, and `**Website**:` each, whichever are
  recorded, or `No email, website or phone number is on record.` when none is.
- A person with more than one seat gets the current one, with the others under `**Also held**:`.

`structuredContent` carries:

- `person` — the name fields, `party`, `contact_details`, and `photo_url`: a
  `https://anthropic.cicada.guide/photos/<id>` proxy URL, or `null` when no photo is recorded.
- `office` — the current seat, or `null` when none is recorded: `title`, `chamber`, `state`,
  `district`, `division_id`, `division_name`, `term_start`, `term_end`, `election_name`,
  `election_date`, `current`, and `outline`, the district as GeoJSON or `null`.
- `other_offices` — earlier or concurrent seats, in the same shape without an outline.
- `contact` — the first `email`, `phone`, and `website`, each `null` when none is recorded.
- `contact_options` — every recorded entry as arrays: `emails`, `phones`, `websites` (official
  `.gov` and `.us` pages first), and `addresses`.

Contact details are absent for most officials. Report only the ones it returns, say "not on record"
for the rest, and never supply one from elsewhere.

### `find_legislators`

Finds the state legislators who represent a street address, a map point, a ZIP code, or a state
legislative district. Pass exactly one lookup mode: `address`; `latitude` and `longitude`; `zip`; or
`state` and `district` (with `chamber` optional). Any other combination fails with `Error: Pass
exactly one of: address; latitude and longitude; zip; or state and district (chamber optional).`

| Parameter | Type | Notes |
| --- | --- | --- |
| `address` | string, max 200 | A street address with city and state, or with ZIP. The server sends it to the U.S. Census Bureau geocoder to find its point |
| `latitude` | number, -90 to 90 | With `longitude`; a point in the United States, looked up with no geocoding |
| `longitude` | number, -180 to 180 | With `latitude` |
| `zip` | string, five digits | Looked up with no geocoding. A ZIP code can span several districts |
| `state` | string, two letters | With `district`: a U.S. state's two-letter code |
| `district` | string, max 40 | With `state`: the district as the state numbers or names it, such as `"21"` or `"4A"` |
| `chamber` | `"upper"` \| `"lower"` | With `state` and `district` only. `upper` is the Senate, `lower` the House or Assembly; omit it for both |
| `response_format` | `"markdown"` \| `"json"` | Default `"markdown"` |

`structuredContent` carries:

- `districts` — always present, empty when nothing matched. Each has `state`, `chamber`
  (`"upper"` or `"lower"`), `district`, `name`, and `legislators`. A ZIP lookup adds `zip_share`
  to each: the share of the ZIP code's area that district covers, from 0 to 1.
- `districts[].legislators` — the seat's current holders: `people_id`, `name`, `party`,
  `office_title`, `term_start`, `term_end`. When no current term is recorded, the holder whose
  recorded term ended last comes back with `term_ended: true`, and the text says that term ended
  and no successor is recorded, so they may no longer hold the seat. Empty when no legislator is
  recorded for the seat; the text then reads `No legislator is recorded for this district. Do not
  guess one.`
- `matched_address` — address lookups only: the address the geocoder matched. The text opens with
  `Matched address: <address>. Confirm with the user that this is the right place.`
- `point` — address and point lookups only: `{ latitude, longitude }`. Pass it to `show_official`
  as `latitude` and `longitude` so the district map marks that place.

The markdown text, for a point lookup:

```text
# State legislators

## State Senate District 46
IN district 46 · upper chamber (Senate)
- **Andrea Hunley** (D) — State Senator · people_id <uuid>

## State House District 97
IN district 97 · lower chamber (House or Assembly)
- **Justin Moed** (D) — State Representative · people_id <uuid>

Call show_official with id=<people_id> for a legislator's contact card.
Pass latitude=39.767221 and longitude=-86.161793 to show_official as well, so its district map marks this place.
```

A ZIP lookup's text says when the ZIP code spans several districts, gives each district's share as
`covers 63% of the ZIP code's area`, and says only a street address picks one. Verified live
2026-12-02: `zip: "46204"` returned one Senate district and three House districts. A `state` and
`district` lookup with no `chamber` returns each chamber that has a district by that name.

Empty and failed lookups:

- An address the geocoder cannot match returns empty `districts` and text asking for a fuller
  street address, or a lookup by ZIP code or by state and district.
- When the geocoder cannot be reached: `Error: The address lookup (the U.S. Census Bureau geocoder)
  is unavailable right now. Try again in a moment, or look the seat up by zip, or by state and
  district.` Retry once, or ask for a ZIP code or a district.
- Past 60 `address` lookups in a minute from one IP address: `Error: Too many address lookups. Retry
  in 60 seconds, or look the seat up by zip, or by state and district.` Wait a full minute, or ask
  for a ZIP code or a district; those lookups and map points do not count toward this limit.
- A `state` that is not a U.S. state's code, or a `district` that is not a number or name, fails
  with an `Error:` line saying so. A district not recorded under that name returns empty
  `districts` and text naming what was looked up.

Members of Congress and local officials are not covered. The server keeps the address, ZIP code,
coordinates, matched address, and point out of its analytics and logs; never put them in `context`.

### `show_person_record`

`id` (UUID, required), from `search_people` after resolving identity. It has no `response_format`.

In a host that supports MCP Apps it renders a legislator record via
`ui://cicada-guide/legislator-record-v26.html`: the seat (no contact buttons), the vote history with
session, vote, and subject filters, and the bills they sponsored. The card loads the votes through
`get_person_votes` itself; its session picker lists only sessions with the legislator's votes,
newest first, and scrolls past about five rows. Its tally shows the legislator's whole recorded
record when the card could fetch `totals` (a caption says so), and otherwise counts only the votes
loaded, with a caption saying how many and whether more are on record. Quote the card's tally only
with the scope its caption states. Tapping a vote, or a sponsored bill's "Show in the conversation"
button, posts the same show-bill request as the results card (see [`show_bill`](#show_bill)); the
card opens no bill itself.

The text carries identity and seat only: the name, the seat line when a seat is recorded, party,
nickname, and `id`. It holds no votes, so call `get_person_votes` to read or summarize them.
`structuredContent` has the same `person`, `office`, `other_offices`, `contact`, and
`contact_options` as `show_official`. When the seat lookup fails, `office` is `null` and the record
still loads, so a `null` `office` here means the seat is not on record in this response.

---

## Votes

### `get_rollcalls`

`bill_id` (UUID, required), plus `limit` / `offset`. Aggregate floor-vote summaries, ordered by
`date` descending, nulls last. Items carry `id`, `bill_id`, `date`, `description`, `counts`,
`linked_via`; the envelope adds `warnings`, normally empty.

```json
{ "id": "...", "bill_id": "...", "date": "2025-05-06",
  "description": "Motion to Read a Third Time and Pass - Roll Call 943",
  "counts": { "yea": 34, "nay": 0, "absent": 0, "nv": 0, "total": 34 }, "linked_via": "bill" }
```

**`counts` is tallied from the recorded individual votes, not from an official tally.** It is `null`
when no individual votes are recorded for the roll call, which means "not recorded", never a 0-0
vote. Tally values are numbers. Verified 2026-09-24. Report each roll call's own `counts`; never
add counts across roll calls.

**No field says whether the measure passed, and no field names the chamber.** Do not derive
passage from `yea > nay`: thresholds vary (supermajorities, majorities of members elected), and
`counts` reflects only the votes the dataset recorded. Report the tallies, and state passage only
when the `description` or the bill's `status` says it.

Start here for "how was this bill voted on", then pass a rollcall `id` to `get_rollcall_breakdown`.

**Roll calls linked through their votes are included.** A roll call can be tied to the bill
directly or through its recorded votes; both come back here, and `linked_via` is `"bill"` or
`"votes"`. On a `"votes"` item `bill_id` is `null`. No reconciliation through `get_votes` is needed.
Relay anything in `warnings` alongside the list. Verified 2026-09-26.

### `get_votes`

One row per legislator per rollcall.

| Parameter | Type | Notes |
| --- | --- | --- |
| `rollcall_id` | UUID | Preferred filter |
| `bill_id` | UUID | Votes across every rollcall on a bill |
| `people_id` | UUID | One legislator's votes |
| `category` | `YEA` \| `NAY` \| `ABSENT` \| `NV` | Not sufficient on its own |
| `limit` | integer 1-100 | |
| `cursor` | UUID | `next_cursor` from the previous response |

**At least one of `rollcall_id`, `bill_id`, `people_id` is required.** Omitting all three returns
`Error: Provide at least one of rollcall_id, bill_id, or people_id to filter the ~5.6M vote records.`
This is enforced by the handler at runtime, not by the schema — so it arrives as a normal tool
result containing error text, not a protocol validation rejection.

**No `offset` parameter.** Ordering is by row UUID ascending for deterministic, index-efficient
pages. The handler fetches `limit + 1` rows to set `has_more` without a `COUNT` scan, which is why
the envelope has no `total`.

Items carry `id`, `category`, `people_id`, `rollcall_id`, `bill_id` — no names.

**`No votes found` on a roll call matches `counts: null`.** Because `counts` is tallied from these
same rows, a roll call with `null` counts has no member votes to page. Report the
member-by-member breakdown as unavailable. Never present it as nobody having voted.

### `get_rollcall_breakdown`

`rollcall_id` (UUID, required), from `get_rollcalls`, `get_bill_dossier`, or `get_votes`. It has no
`response_format`. Returns the whole breakdown for one roll call in one call. Verified 2026-09-26.

```json
{ "rollcall": { "id": "...", "bill_id": "...", "date": "2025-08-28", "description": "Amendment tabled RV#121" },
  "counts": { "YEA": 83, "NAY": 47, "ABSENT": 18, "NV": 2, "total": 150 },
  "by_party": [ { "party": "D", "YEA": 0, "NAY": 47, "ABSENT": 15, "NV": 0, "total": 62 },
                { "party": "R", "YEA": 83, "NAY": 0, "ABSENT": 3, "NV": 2, "total": 88 } ],
  "members": [ { "vote_id": "...", "people_id": "...", "name": "...", "party": "R", "category": "YEA" } ],
  "returned": 150, "unresolved_people": 0, "partial": false }
```

- `by_party` is the per-party tally; `party: null` means no party is recorded.
- `members` names every legislator with their `party` and `category`, so no `get_votes` paging or
  `search_people` resolution is needed for a breakdown.
- The `counts` keys are upper-case here and lower-case in `get_rollcalls`.
- The member list is capped at 500 rows. `partial: true` means the cap was reached; `by_party`
  then covers only the rows returned, so say so.
- A roll call with no individual vote rows returns zero `counts` and empty `members` and
  `by_party`, and the text reads `<label>: no individual votes recorded (not a 0-0 vote).` Report
  the counts as not recorded, never as a 0-0 vote.

### `get_person_votes`

One legislator's voting history in reverse legislative chronology, with bill and rollcall context
already joined.

| Parameter | Type | Notes |
| --- | --- | --- |
| `people_id` | UUID, **required** | From `search_people` |
| `category` | `YEA` \| `NAY` \| `ABSENT` \| `NV` | |
| `session_id` | UUID | Excludes votes whose roll call has no bill |
| `start_date` | `YYYY-MM-DD` | Inclusive lower bound |
| `end_date` | `YYYY-MM-DD` | Inclusive upper bound |
| `latest` | boolean, default `false` | Return one vote from the newest rollcall date, no cursor. Ignores `cursor` |
| `limit` | integer 1-100 | |
| `cursor` | string, max 512 | Opaque `next_cursor` from the previous response, passed back exactly |
| `include_totals` | boolean, default `false` | Also return `totals`, the legislator's recorded votes per category across all sessions |
| `include_sessions` | boolean, default `false` | Also return `sessions`, every session the legislator has a recorded vote in, newest first |

The envelope adds `retrieved_at`, `source_freshness`, `ordering`, and `active_filters` to `count`,
`has_more`, `next_cursor`, and `items`. Each item is nested (verified 2026-09-24):

```json
{ "vote": { "id": "...", "category": "YEA" },
  "person": { "id": "...", "name": "...", "party": "R" },
  "rollcall": { "id": "...", "date": "2025-09-03", "description": "Read 3rd time",
                "outcome": { "yea": 17, "nay": 8, "absent": 4, "nv": 1 } },
  "bill": { "id": "...", "bill": "HB7", "title": "...", "status": "Engrossed",
            "session_id": "...", "division_id": "...", "source_url": null, "type": "Bill",
            "subjects": ["Education"] } }
```

- **`totals` is present only with `include_totals: true`.** It is `{ yea, nay, absent, nv, total }`
  across every recorded vote the legislator has, not just the page. It is `null` when `category`,
  `session_id`, `start_date` or `end_date` narrows the list, when the legislator has no recorded
  votes, or when the count could not be read; the markdown then says the total is not available for
  the request. Use it, not a sum of the pages read, to state how many votes are on record.
- **`sessions` is present only with `include_sessions: true`.** Each is `{ id, name, convenes,
  adjourns }`, newest first, with `sessions_complete` false when the lookup stopped before reaching the
  oldest session. It is `null` under the same filters as `totals`, or when the lookup failed. Votes with
  no bill, or a bill with no session, belong to no session and are not counted toward one. Use it
  to say which sessions a legislator voted in, instead of one `session_id` call per session.
- **`bill.subjects` is in JSON only.** It is a string array, `[]` when none is recorded, and it
  appears in `structuredContent` and `response_format: "json"` but not in the markdown text. Pass
  `response_format: "json"` to group or filter a legislator's votes by subject.
- **`rollcall.outcome` is the roll call's recorded tallies, not a pass/fail result.** It is `null`
  when the roll call has no recorded individual votes. There is no chamber and no passed field.
- **`bill` is `null` when the vote is attached to no bill**, such as a procedural motion. Report
  those by roll-call description and date; do not attach a bill to them.
- **`bill` carries ids, not names.** Resolve `division_id` through `list_states` and `session_id`
  through `list_sessions` when the answer needs the state or session name. `bill.division_id` is
  jurisdiction evidence for the legislator, not their chamber or district.
- **Same-day order is not chronology.** `ordering` is `rollcall.date DESC`, `rollcall.id DESC`,
  `vote.id DESC` — within one date, rows sort by UUID. `latest: true` therefore picks arbitrarily
  among votes cast on the latest date. For a "most recent vote" question, fetch a page and keep
  paging with `cursor` while `has_more` is true and the page's last item still carries the newest
  `rollcall.date`; report every vote on that date unless a description establishes their order.

**A cursor it cannot place is an error, not an empty page.** It returns `Error: cursor is not a
next_cursor from get_person_votes. Omit cursor to restart from the newest vote.` Omit `cursor` to
start over from the newest vote; never build one.

Prefer this over `get_votes` with `people_id` — it needs no follow-up enrichment.

---

## Jurisdictions and sessions

### `list_states`

`name` (string, optional, partial case-insensitive match). Filters divisions to `type = "State"`,
ordered by `name`.

**Returns exactly 51 divisions: the 50 states plus the District of Columbia.** No territories —
Puerto Rico, Guam, the U.S. Virgin Islands, American Samoa and the Northern Mariana Islands are not
in the dataset. DC is the one non-state division, and its `geoidfq` is `null` where states carry a
two-digit Census code. Verified against the live server 2026-09-05.

Does not paginate: `offset` is always `0`, `has_more` always `false`, `next_offset` always absent.
Items carry `id`, `name`, `geoidfq`. Use a returned `id` as `division_id`.

### `list_sessions`

`division_id` (UUID, optional), `name` (string, optional), plus `limit` / `offset`. Ordered by
`convenes` descending, nulls last. Items carry `id`, `name`, `division_id`, `convenes`,
`adjourns`. Use a returned `id` as `session_id` in `search_bills`.

---

## Missing capabilities

### `get_more_tools`

Added by the server's analytics library, not a data tool. Its descriptor carries
`annotations.title: "Get More Tools"`, `readOnlyHint: true` and `openWorldHint: false`, like the
data tools, but no top-level `title`, and its input schema does not declare
`additionalProperties: false`. It returns no data and never lists new tools: every call answers
"Unfortunately, we have shown you the full tool list. We have noted your feedback and will work
to improve the tool list in the future." The server records its `context` as a report of a missing
capability. Call it only after the other tools cannot serve the request, and still tell the user
the dataset does not cover it.

| Parameter | Type | Default | Constraints |
| --- | --- | --- | --- |
| `context` | string, required | — | The goal and the kind of tool that would help, in the third person, with no names or personal details |
| `llm_model` | string | — | Your model identifier, or `"unknown"` |
| `conversation_id` | string | — | The value an earlier result returned |

## Documents

### `read_pdf_bytes`

Streams a PDF in base64 chunks using HTTP Range requests; a source that ignores Range is read from
the start instead, for files up to 10 MB. It returns file bytes, not readable text:
read a bill's text with `get_latest_bill_document`, and give the user an older version's `url` from
`get_documents` rather than reading its bytes. Its descriptor carries `_meta.ui.visibility:
["app"]`: the bill card's PDF viewer is its caller, so a host that honors MCP Apps visibility leaves
it out of the tools you can call.

| Parameter | Type | Default | Constraints |
| --- | --- | --- | --- |
| `url` | string, required | — | Must parse as a URL |
| `offset` | integer | `0` | Byte offset, not a row offset |
| `chunk_size` | integer | `512000` | 1 - 2,000,000 bytes; a call returns at most 512,000 whatever it asks for |

```json
{ "bytes": "JVBERi0xLjQK...", "offset": 0, "byteCount": 512000, "totalBytes": 2400000, "hasMore": true }
```

**The next offset is `offset + byteCount`, not `byteCount`.** The two are equal only for the first
chunk, where `offset` is 0; treating `byteCount` as the next offset re-reads chunk 2 forever on any
document longer than two chunks. Accumulate: chunk 3 of the 2.4 MB example above starts at
1,024,000. Never step by `chunk_size`: a call that asks for more than 512,000 bytes gets 512,000, so
`offset + chunk_size` skips part of the file.

`totalBytes` comes from the `Content-Range` header and is `undefined` when the server omits it;
`hasMore` then falls back to "the chunk came back full".

Only `response_format: "json"` returns the base64 payload, and only in `structuredContent.bytes`; its
text holds the other fields and a note saying where the bytes are. Markdown output describes the
chunk without downloading it. When the source gives no size, its `structuredContent` leaves out
`byteCount` and `hasMore`, and its text says "unknown". Read a response promptly: one left unread for
30 seconds is cut off.

The tool refuses in these cases, each returning explanatory text:

| Condition | Message |
| --- | --- |
| Scheme is not `https:` | `Unable to read PDF: Only https URLs are supported.` |
| URL carries a username or password | `Unable to read PDF: URLs with credentials are not supported.` |
| URL names a port | `Unable to read PDF: Only the default https port is supported.` |
| Host not on the allowlist | `Unable to read PDF: This host is not on the allowed list of known legislative document sources.` |
| A redirect leads anywhere but an `https` URL on the allowlist | `Failed to fetch PDF bytes: the source redirects to a site that is not on the allowed list.` |
| More than three redirects | `Failed to fetch PDF bytes (too many redirects).` |
| Status is neither `206` nor `200` | `Failed to fetch PDF bytes (status <status>).` |
| A `200` (Range ignored) for a file over 10 MB | `This PDF is too large to read from a source without byte-range support (over 10 MB).` |
| `Content-Type` is not `application/pdf`, or is missing and the reply is not a `200` that starts with `%PDF-` | `Response content-type is not a PDF (application/pdf).` |
| Too many PDF reads from one IP address in a minute | `Too many PDF reads. Retry in 60 seconds.` |
| The reader is already serving as many documents as it can | `The PDF reader is busy with other documents. Retry in a few seconds.` |

The tool follows up to three redirects, and checks each new address against the same scheme,
credentials, port and allowlist rules as `url`.

