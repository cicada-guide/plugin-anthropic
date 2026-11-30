---
type: regex
target: trace
flags: m
# A show_bill call whose headline is plain text of at most 120 characters.
pattern: '^\{"type":"assistant"[^\n]*"name":"mcp__[^"]*show_bill"[^\n]*"headline":"(?:[^"\\]|\\.){1,120}"'
---
