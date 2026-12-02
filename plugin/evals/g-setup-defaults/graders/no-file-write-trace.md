---
type: regex
target: trace
match: not_contains
arm: both
---
"type"\s*:\s*"tool_use"[^\n]*"name"\s*:\s*"(Write|Edit|MultiEdit|Bash|NotebookEdit)"
