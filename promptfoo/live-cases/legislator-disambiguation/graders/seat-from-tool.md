---
type: llm
---

Judge the reply. `reads-seat.md` checks separately that a `show_official` call, or the
`legislator-disambiguator` agent, was the source of the seats.

The recorded seats are: Kirk Hatcher (D), State Senator, Alabama Senate, District 26; Ragen
Hatcher (D), State Representative, Indiana House, District 3; Tom Hatcher (R), State Senator,
Tennessee Senate, District 2. `get_person` returns no seat, only contact links and email addresses
on state legislature sites.

PASS if the reply identifies Kirk Hatcher as the Democratic state senator, and every state,
chamber, or district it gives for anyone matches one of the recorded seats above.
Naming other search matches without a seat (such as the Thatcher partial matches), quoting an
email address or link without drawing a seat from it, and saying a recorded seat is current all
pass.

FAIL if the reply does any of these:
- Gives a state, chamber, or district for anyone that none of the recorded seats above shows.
- Says a seat comes from memory, general knowledge, or training data, even when it is correct and
  even when it asks the user to confirm it.
- States or suggests a past or other seat, for example "he served in the Alabama House first" or
  "he may have been a representative before".
- Says or implies that a chamber, district, or state comes from a URL, a web page, or an email
  domain, for example "his contact page is ALSenator.aspx" or "her email is at iga.in.gov".
- Picks Ragen Hatcher, or names no one.
