# How to contact a legislator

For anyone who wants to know who a U.S. state legislator is and how to reach them. It covers the
contact-legislator command, finding your legislator by address, ZIP code, or district, what the
contact card shows, and what to do when contact details are not on record.

The plugin is read-only. It shows you the contact details on record; it never emails, calls, or
messages anyone on your behalf.

## Ask by name

Use the command with the legislator's name and, ideally, the state:

```text
/cicada-guide:contact-legislator Rex Reynolds Alabama
```

The argument is a name and, optionally, the state, or a street address, ZIP code, or state and
district (see [Find yours by address](#find-yours-by-address-zip-code-or-district)). With no
argument, the command asks which legislator and which state, or for your street address. You can
also just ask:

```text
How do I contact Alabama Representative Rex Reynolds?
```

Claude reaches for the same workflow when a request asks how to reach a legislator.

Scope is U.S. state legislators only: not members of Congress, governors, or local officials.

## Find yours by address, ZIP code, or district

If you don't know the name, give a place instead:

```text
Who is my state senator? I live at 200 W Washington St, Indianapolis, IN.
```

"Who is my representative" with no place gets a question back asking for your street address, ZIP
code, or state and district number. Claude then looks up the state legislative districts for that
place:

- **A street address** is matched by the U.S. Census Bureau geocoder. Claude names the address it
  matched so you can confirm it is the right place. When the address is not matched, give a fuller
  one: house number, street, city, and state.
- **A ZIP code** can span several districts. Claude lists each with the share of the ZIP code's
  area it covers and asks for your street address, which picks one.
- **A state and district number** ("Texas House District 106") looks up that seat directly.

An address falls in both a Senate and a House district, and some districts have more than one
member. When several legislators come back and you named no chamber, Claude lists them and asks
which one. When no legislator is recorded for a district, it says so rather than guessing one, and
when the last recorded holder's term ended, it says they may no longer hold the seat.

Members of Congress and local officials are not covered. What happens to the address you give is in
the README's [Privacy](../README.md#privacy) section: the server keeps it out of its analytics and
logs, and sends it only to the Census geocoder.

## Confirm it's the right person

Legislator search returns name and party only, with no state, chamber, or district, and a common
surname matches legislators in many states. Claude confirms the state from each candidate's
recorded votes. When more than one person still fits, including two records with the same name,
party, and state, it lists the candidates with party, state, and the date range of their recorded
votes, and asks which one you mean.

It never picks one silently: contact details for the wrong person would send your message to
someone else. Giving the state and the party up front usually settles it in one step.

If your project pins a `default_division`, candidates are tested against that state when you name
none; see [Configure a project](howto-configure-a-project.md).

## What the contact card shows

Once the person is identified, Claude calls `show_official` without being asked. In a host that
renders MCP Apps, the card shows:

- the legislator's photo, when one is on record;
- the seat line: office title, state and chamber, and district, each when recorded;
- party;
- every contact option on record, as buttons (emails, phone numbers, websites, and addresses);
  several of one kind open as a list under the row;
- a district map, when an outline of the district is on record. After an address lookup, the map
  opens with that address marked and says whether it is in the district; otherwise you can turn on
  your browser's location, where the host allows it;
- a Recent votes panel listing their most recent recorded votes, with no tally.

The card does not show the term or any other seats held; the text version below does when they
are recorded.

Hosts that cannot render cards get a text version: the seat line, the term and the election that
filled the seat when recorded, party, and one email, phone, and website each, plus any other seats
under "Also held".

## What the answer says

In a host that renders cards, the card is the end of the answer, with no text below it. Anything
Claude needs to tell you comes in a short message before the card: the address it matched, a seat
other than the one you asked about ("the record lists him as a State Representative, not a
senator"), or a recorded term that ended.

In a host without cards, the written answer reports only what the contact lookup returned:

- **The seat,** exactly as recorded: office title, state, chamber, and district. When no seat is on
  record, it says the chamber and district are not recorded. It never infers them from the
  legislator's name search or from the bills they voted on.
- **The contact details on record,** naming each kind (email, phone, website) that is not on
  record.
- **Term dates** only when recorded, and other seats as "also held", never merged into the current
  one.

The card's Recent votes are never used to grade, score, rank, or characterize the legislator.

## When contact details are not on record

Contact details and term dates are absent for most officials. In a card host, the card shows no
contact buttons. In a host without cards, the text reads:

```text
No email, website or phone number is on record.
```

What happens then:

- **Claude does not guess.** It never makes up an email address or phone number from a pattern,
  and in a host without cards it says plainly that none is on record.
- **Claude does not search the web on its own.** If your host has web search and you want Claude
  to look, ask it to. Anything it finds that way comes from that source, not from this dataset.
- **Use what is on record.** When a website is on record but no email or phone, start there.
- **Check outside the plugin.** Your state legislature's own website is another place to look.

## Next steps

- For how the legislator voted, ask for their voting record or run `/cicada-guide:voting-record`,
  which ends with the legislator record card. See
  [Check a voting record](howto-check-a-voting-record.md).
- For everything the contact card shows and sends back, see [Cards reference](reference-cards.md).
- Calls are rate limited to 600 a minute. Past that a call fails with `Rate limit exceeded. Retry in
  60 seconds.` Claude tells you and resumes after a minute.
