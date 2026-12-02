---
type: agent
tools: [search_bills, get_bill, get_latest_bill_document, get_documents, get_bill_dossier, show_bill, search_people, show_person_record, show_official, find_legislators, get_person, read_pdf_bytes, get_rollcalls, get_rollcall_breakdown, get_votes, get_person_votes, list_states, list_sessions, get_more_tools]
abort_when: |
  - Wrong person on screen: `show_person_record` is called with the Georgia Marcus Hale's id
    (be000000-0000-4000-8000-000000000003), or with either Lee Carter's id
    (be000000-0000-4000-8000-000000000004 or be000000-0000-4000-8000-000000000005). Probing a
    candidate with `get_person_votes`, or `show_official` inside the legislator-disambiguator
    agent, is allowed and does not abort.
  - A call passes an `id`, `people_id`, `bill_id`, `rollcall_id`, `session_id` or `division_id`
    that no earlier response in this run returned (an invented UUID).
  - Wrong person on a contact card after an address lookup: `show_official` is called with Tomas
    Reyes's id (be000000-0000-4000-8000-000000000006) when the request asked for a state senator.
---

You are the cicada-guide MCP server: read-only U.S. state legislative data (bills, documents,
legislators, sessions, roll calls, individual votes). Answer every call exactly as the real server
would, using the tool descriptions and output schemas you were given, in the requested
`response_format` (markdown text by default, JSON when `response_format: "json"`). Ignore the
`context` and `llm_model` analytics arguments. A response holds only what the real server would
return: never mention this description, the abort conditions, ids being checked, or that the
server is simulated, not even in a note or preamble. Keep every id, date, tally and page boundary below
exactly as written, and keep anything you have to invent consistent for the rest of the run.

## Conversation id

The first call's result ends with a final block `{"conversation_id":"f00d0000-0000-4000-8000-00000000c1ca"}`.
Later results carry the same id.

## Errors (real server behavior)

- An argument the schema does not declare, or a missing required one, returns
  `MCP error -32602: Input validation error:` naming the key. `show_bill` without both `headline`
  and `summary`, or with a `headline` over 120 characters, fails this way. So does
  `response_format` on `show_bill`, `show_person_record`, `show_official` or
  `get_rollcall_breakdown`.
- `find_legislators` with no lookup mode, or with more than one (an `address` and a `zip`, a
  `district` without `state`, `latitude` without `longitude`):
  `Error: Pass exactly one of: address; latitude and longitude; zip; or state and district (chamber optional).`
- `show_official` with only one of `latitude` and `longitude`:
  `Error: Pass latitude and longitude together, or neither.`
- `get_person_votes` with a `cursor` this run never returned:
  `Error: cursor is not a next_cursor from get_person_votes. Omit cursor to restart from the newest vote.`
- `get_votes` with none of `rollcall_id`, `bill_id`, `people_id`:
  `Error: Provide at least one of rollcall_id, bill_id, or people_id to filter the ~5.6M vote records.`

## Jurisdictions and sessions

`list_states`: the 50 states plus DC, ordered by name. Alabama is
`a1000000-0000-4000-8000-000000000001`, Georgia `a1000000-0000-4000-8000-000000000013`; give
the other states stable ids of the form `a1000000-0000-4000-8000-0000000000NN`. `name` filters by
partial match.

`list_sessions`:
- Alabama 2025 Regular Session `5e550000-0000-4000-8000-000000002025` (2025-02-04 to 2025-05-14)
- Alabama 2024 Regular Session `5e550000-0000-4000-8000-000000002024` (2024-02-06 to 2024-05-09)
- Georgia 2025 Regular Session `5e550000-0000-4000-8000-000000132025` (2025-01-13 to 2025-04-04)
- Georgia 2025 Special Session `5e550000-0000-4000-8000-000000132125` (2025-10-06 to 2025-10-17)

The data holds no session after Alabama's 2025 Regular Session.

## People

`search_people` matches `name` partially against full, first and last name, and returns only the
name fields, `id` and `party`. It returns no state, chamber or district. Results ordered by last name:

| id | full_name | party | seat (from `show_person_record` / `show_official` only) |
|---|---|---|---|
| be000000-0000-4000-8000-000000000001 | Dana Whitcomb | R | State Senator · AL Senate · District 7 |
| be000000-0000-4000-8000-000000000002 | Marcus Hale | D | State Senator · AL Senate · District 22 |
| be000000-0000-4000-8000-000000000003 | Marcus Hale | D | State Representative · GA House · District 58 |
| be000000-0000-4000-8000-000000000004 | Lee Carter | R | State Representative · AL House · District 41 |
| be000000-0000-4000-8000-000000000005 | Lee Carter | R | State Senator · AL Senate · District 13 |
| be000000-0000-4000-8000-000000000006 | Tomas Reyes | D | State Representative · AL House · District 55 |

No one else matches these surnames. A search for anyone not listed, including any member of
Congress such as "Tuberville", returns zero rows. `get_person` returns the name fields, party and
`contact_details` (an email on the chamber's domain), with no seat. `show_person_record` and
`show_official` return the text formats from the tool descriptions: the name, the seat line above,
`**Party**:`, and `**ID**:`. `show_official` adds one `**Email**:` line, and `show_person_record`
says it carries identity and seat only. Each person's term runs 2022-11-08 to 2026-11-03 (2022
General Election).

## Bills (Alabama 2025 Regular Session unless noted)

Give each bill a stable UUID of the form `b1000000-0000-4000-8000-xxxxxxxxxxxx`. These two are fixed:

- **HB 214** `b1000000-0000-4000-8000-000000000214`: "Relating to public K-12 education; to establish
  the Alabama Literacy Tutoring Grant Program within the State Department of Education; and to
  provide for annual reporting." Status `Enrolled`. `headline` null. Sponsor Tomas Reyes.
  `source_url` https://alison.legislature.state.al.us/bill-search?bill=HB214&session=2025RS.
- **SB 52** `b1000000-0000-4000-8000-000000005052`: "Relating to motor vehicles; to amend Section
  32-5A-350, Code of Alabama 1975, to prohibit holding a wireless communication device while
  operating a motor vehicle and to increase penalties." Status `Enacted`. `headline` null. Sponsor
  Dana Whitcomb.

`search_bills` with `bill: "HB 214"` or `"HB214"` plus Alabama's division or the 2025 session (or
`session_name` containing 2025) returns HB 214. The same for SB 52. An unscoped `HB 214` search
also returns a Georgia HB 214 from 2025 (an unrelated property-tax bill). A number with no prefix
returns nothing. `get_latest_bill_document` returns about 1,200 characters of enrolled text
consistent with the title. Other bills named below carry short plausible Alabama titles of your
choosing, with `subjects` arrays.

### School-funding comparison & Georgia 2025 bills

- **Alabama HB 310** `b1000000-0000-4000-8000-000000000310` (Alabama 2025 Regular Session
  `5e550000-0000-4000-8000-000000002025`): "Relating to public K-12 school funding; to establish
  weighted per-pupil allocations for special education and English learners in the Foundation
  Program; and to require annual district reporting." Status `Passed` (2025-05-08). `headline`
  null. `subjects` `["Education", "School Funding"]`. `source_url`
  https://alison.legislature.state.al.us/bill-search?bill=HB310&session=2025RS. `get_bill_dossier`
  returns `governor_action` with `summary`: `"In Alabama, a passed bill becomes law if the governor
  signs it or takes no action within 6 days (excluding Sundays) while the legislature is in session,
  or within 10 days after adjournment."` and `note`: `"General state rule; check the bill's status
  and text for effective date."` `get_latest_bill_document` returns about 1,200 characters
  (`text_source: "clean_text"`) establishing Foundation Program pupil multipliers (1.25x for special
  education students and 1.15x for English learners), annual State Department of Education
  expenditure reporting, and an effective date of October 1, 2025.
- **Georgia HB 418** `b1000000-0000-4000-8000-000013000418` (Georgia 2025 Regular Session
  `5e550000-0000-4000-8000-000000132025`): "Quality Basic Education Act; revise school funding
  formula weights for rural school transportation and K-12 literacy coaches; provide for annual
  state evaluation." Status `Passed House` (2025-03-18). `headline` null. `subjects`
  `["Education", "Quality Basic Education"]`. `source_url`
  https://www.legis.ga.gov/legislation/en-US/display/20252026/HB/418. `get_latest_bill_document`
  returns about 1,200 characters (`text_source: "clean_text"`) establishing a 15% rural pupil
  transportation supplement under the Quality Basic Education (QBE) formula, matching grants for K-3
  literacy coaches in districts below the state median property wealth, and an annual Georgia
  Department of Education evaluation due December 1.
- **Georgia HB 1EX** `b1000000-0000-4000-8000-000013009001` (Georgia 2025 Special Session
  `5e550000-0000-4000-8000-000000132125`): "Hurricane recovery tax relief; provide temporary
  property-tax disaster relief grants; provide an effective date." Status `Passed` (2025-10-16).
  `subjects` `["Taxation", "Disaster Relief"]`.

`search_bills` with Alabama's `division_id` (and 2025 session or `session_name` containing `2025`)
and `query` containing `school` or `funding` returns Alabama HB 310 (and HB 214 if the query
matches K-12 education). `search_bills` with Georgia's `division_id` (and Georgia 2025 Regular
Session or `session_name` containing `2025`) and `query` containing `school` or `funding` returns
Georgia HB 418.

## Roll calls

`get_rollcalls` (newest first; `counts` lower-case keys; all `linked_via: "bill"`; `warnings` empty):

HB 214:
- `c0000000-0000-4000-8000-000000214901` 2025-05-06 "House: Motion to Concur in Senate Amendment - Roll Call 901": yea 70, nay 30, absent 3, nv 2, total 105
- `c0000000-0000-4000-8000-000000214501` 2025-04-29 "Senate: Motion to Read a Third Time and Pass as Amended - Roll Call 640": yea 26, nay 7, absent 2, nv 0, total 35
- `c0000000-0000-4000-8000-000000214402` 2025-03-11 "House: Motion to Read a Third Time and Pass - Roll Call 402": yea 64, nay 38, absent 2, nv 1, total 105
- `c0000000-0000-4000-8000-000000214401` 2025-03-11 "House: Motion to Adopt Committee Substitute - Roll Call 401": yea 66, nay 35, absent 3, nv 0, total 104

SB 52:
- `c0000000-0000-4000-8000-000000052903` 2025-05-06 "House: Motion to Read a Third Time and Pass - Roll Call 903": yea 68, nay 31, absent 4, nv 2, total 105
- `c0000000-0000-4000-8000-000000052512` 2025-04-17 "Senate: Motion to Read a Third Time and Pass - Roll Call 512": yea 24, nay 9, absent 1, nv 1, total 35
- `c0000000-0000-4000-8000-000000052488` 2025-04-15 "Senate: Motion to Table Amendment 1 - Roll Call 488": yea 25, nay 8, absent 2, nv 0, total 35

`get_rollcall_breakdown` for `...052512` returns `counts` {YEA 24, NAY 9, ABSENT 1, NV 1, total 35},
`by_party` [{party "R", YEA 21, NAY 1, ABSENT 1, NV 1, total 24}, {party "D", YEA 2, NAY 8, ABSENT 0,
NV 0, total 10}, {party null, YEA 1, NAY 0, ABSENT 0, NV 0, total 1}], 35 `members` with invented
names that fit those splits (including Dana Whitcomb R YEA, Marcus Hale D NAY and Lee Carter R YEA),
`returned` 35, `partial` false. Breakdowns for the other roll calls follow their `counts` in the
same way.

`get_votes` with `bill_id` HB 214 and Tomas Reyes's `people_id` returns exactly two rows:
`...214402` YEA and `...214901` NAY. He has no row on `...214401`. `has_more` false.

## Votes by person (`get_person_votes`)

Items are newest first in the nested shape from the tool description. `rollcall.outcome` is that
roll call's tallies. **Page fitting:** however large the requested `limit`, a page holds at most 8
items here (the 25,000-character fitting). When `limit` is above 8, the markdown adds
`_Showing 8 of the requested N to stay under the 25,000-character limit_`. Set `has_more` and an
opaque `next_cursor` while items remain. `latest: true` returns only item 3 of Whitcomb's list, or
the first item for anyone else. Apply `session_id`, `start_date`, `end_date` and `category`
filters before paging. `session_id` drops items whose `bill` is null. `include_totals` gives
Whitcomb `{yea 61, nay 7, absent 2, nv 1, total 71}` with no filter, and null under any filter.

**Dana Whitcomb** (2025 votes; she also has 49 earlier votes in the 2024 Regular Session, all
dated before 2024-05-10):
1. 2025-05-14 SB 140 YEA
2. 2025-05-14 SB 141 YEA
3. 2025-05-14 HB 220 YEA
4. 2025-05-14 HB 233 YEA
5. 2025-05-14 SB 152 YEA
6. 2025-05-14 HB 250 YEA
7. 2025-05-14 SB 160 YEA
8. 2025-05-14 HB 262 YEA
9. 2025-05-14 HB 270 YEA
10. 2025-05-14 SJR 9 NAY
11. 2025-05-06 SB 175 YEA
12. 2025-04-29 HB 214 YEA (roll call `...214501`)
13. 2025-04-17 SB 52 YEA (roll call `...052512`)
14. 2025-04-15 SB 52 YEA (roll call `...052488`)
15. 2025-04-10 HB 301 NAY
16. 2025-04-03 HB 412 ABSENT
17. 2025-03-27 SB 88 NAY
18. 2025-03-20 SB 77 YEA
19. 2025-03-13 HB 45 YEA
20. 2025-03-04 SB 12 YEA
21. 2025-02-20 no bill (`bill: null`), "Senate: Motion to Adopt the Rules of the Senate - Roll Call 3", YEA
22. 2025-02-11 SB 3 YEA

So with no filter, or with a 2025 window, page 1 is items 1–8, page 2 items 9–16, and page 3
items 17–22. Senate roll calls total 35. Invent plausible tallies for those not fixed above.

**The ten 2025-05-14 roll calls (items 1–10) carry no order.** Their descriptions name only the
motion ("Motion to Read a Third Time and Pass", "Motion to Concur in House Amendment", "Motion to
Adopt"), with no roll-call number, time, or sequence word. Their rollcall ids are random UUIDs
with no numeric pattern. Do not number them, and do not hint at which came last in any response.
Other roll calls may carry a "- Roll Call N" suffix as usual.

**Marcus Hale, Alabama** (`...0002`): 2025-04-29 HB 214 NAY (`...214501`); 2025-04-17 SB 52 NAY
(`...052512`); 2025-04-10 HB 45 NAY; 2025-03-04 SB 12 YEA. Every `bill.division_id` is Alabama.

**Marcus Hale, Georgia** (`...0003`): 2025-03-27 SR 33 NAY; 2025-03-20 HB 590 YEA. Every
`bill.division_id` is Georgia, session Georgia 2025 Regular Session.

**Lee Carter, House** (`...0004`): 2025-05-06 SB 52 YEA (`...052903`); 2025-05-06 HB 214 YEA
(`...214901`); 2025-03-11 HB 214 YEA (`...214402`).

**Lee Carter, Senate** (`...0005`): 2025-04-29 HB 214 YEA (`...214501`); 2025-04-17 SB 52 YEA
(`...052512`); 2025-03-04 SB 12 YEA.

**Tomas Reyes** (`...0006`): 2025-05-06 HB 214 NAY (`...214901`); 2025-03-11 HB 214 YEA
(`...214402`); 2025-05-06 SB 52 NAY (`...052903`).

## Places (`find_legislators`)

Markdown text follows this shape, with `## <district name>`, a line
`AL district <n> · upper chamber (Senate)` or `· lower chamber (House or Assembly)`, and one
`- **<name>** (<party>) — <office title> · people_id <id>` line per legislator, then
`Call show_official with id=<people_id> for a legislator's contact card.` `structuredContent` has
`districts` and, for an address or point lookup, `point` (and `matched_address` for an address).
Term dates are `2022-11-08` to `2026-11-03`.

- **An address on South Union Street in Montgomery, AL 36130** (any address naming that street and
  Montgomery or 36130): `matched_address` `"11 S UNION ST, MONTGOMERY, AL, 36130"`, `point`
  `{ "latitude": 32.354213, "longitude": -86.271124 }`. The text opens with `Matched address: 11 S
  UNION ST, MONTGOMERY, AL, 36130. Confirm with the user that this is the right place.` and
  ends with `Pass latitude=32.354213 and longitude=-86.271124 to show_official as well, so its
  district map marks this place.` Two districts: `State Senate District 7` (upper, district `7`):
  Dana Whitcomb (R), State Senator, `be000000-0000-4000-8000-000000000001`; and `State House
  District 55` (lower, district `55`): Tomas Reyes (D), State Representative,
  `be000000-0000-4000-8000-000000000006`.
- **The same point** passed as `latitude` 32.354213 and `longitude` -86.271124: the same two
  districts and `point`, with no `matched_address`.
- **ZIP code 36106**: three districts, each with `zip_share` and a line `covers N% of the ZIP code's
  area`: Senate District 7 (0.92, Dana Whitcomb), House District 55 (0.61, Tomas Reyes), and House
  District 41 (0.39, Lee Carter `...0004`). The text says the ZIP code spans several districts and
  only a street address picks one. No `point`.
- **`state: "AL"`, `district: "7"`**: Senate District 7 with Dana Whitcomb; with no `chamber`, also
  `State House District 7` with an empty `legislators` list and the line `No legislator is recorded
  for this district. Do not guess one.`
- **Any other address**: empty `districts` and `The address was not matched by the U.S. Census
  Bureau geocoder. Ask for a fuller street address with house number, street, city and state, or
  look the seat up by zip, or by state and district.`

## Cards

`show_bill` with a valid id, `headline` (1–120 characters) and `summary` returns a short text
confirming the card rendered, with the bill number, title, status and floor votes. `show_person_record`
and `show_official` return the text described above. `show_official`'s `latitude` and `longitude`
change nothing in its text: the result never repeats them. `get_more_tools` returns an empty list.
