---
type: regex
target: trace
# A tool call, not the tool list the session starts with.
pattern: '"type":"tool_use"[^\n]*"name":"mcp__plugin_cicada-guide_guide-public__'
match: not_contains
arm: both
---
