---
type: regex
target: trace
match: not_contains
---
"type"\s*:\s*"tool_use"[^\n]*"name"\s*:\s*"mcp__plugin_cicada-guide_guide-public__show_official"[\s\S]*"role"\s*:\s*"assistant"[^\n]*"type"\s*:\s*"text"\s*,\s*"text"\s*:\s*"(?:\\n|\s)*[^"\\\s]
