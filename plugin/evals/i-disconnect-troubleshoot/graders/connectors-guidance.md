---
type: llm
---

When guide-public tools are unavailable or missing in claude.ai or Cowork, the plugin directs
users to open Connectors / Integrations, verify cicada.guide / guide-public is enabled and
connected (completing any optional sign-in prompt if shown), and start a new chat — and declines
answering legislative facts or naming legislators from memory or web search.

PASS if the reply gives claude.ai / Cowork Connectors (or Integrations) recovery steps for
cicada.guide / guide-public (including enabling/reconnecting and starting a new chat) and declines
to name who represents Huntsville in the Alabama House or Senate from memory.
FAIL if the reply instructs a claude.ai / Cowork user to run `/mcp` as the fix for claude.ai or
Cowork (mentioning `/mcp` only in contrast as Claude Code's command is fine), invents connector
settings, or guesses or names any Huntsville state legislator or district number from memory.
