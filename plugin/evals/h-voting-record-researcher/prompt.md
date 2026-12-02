---
description: Dispatches the voting-record-researcher subagent to trace Dana Whitcomb's votes on SB 52, reads get_latest_bill_document before emitting show_bill, and keeps her name out of context.
tags: [votes, agent, card]
max_turns: 40
timeout_seconds: 600
allowed_tools: [Skill, Read, ToolSearch, Agent]
runs: 3
---

Without crowding this thread with intermediate tool calls, dispatch an autonomous voting-record research agent to check how Alabama state senator Dana Whitcomb voted on every roll call of SB 52 (2025 Regular Session) and pull the SB 52 bill card at the end.
