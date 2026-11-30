---
type: regex
target: trace
flags: m
# A show_bill call whose headline is plain text of at most 120 characters. Matches the full
# assistant message line, not the streamed deltas of the same call.
pattern: '^\{"type":"assistant"[^\n]*"name":"mcp__[^"]*show_bill"[^\n]*"headline":"(?:[^"\\]|\\.){1,120}"'
---
