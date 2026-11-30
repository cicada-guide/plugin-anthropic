---
type: regex
target: trace
flags: m
# Claude's own text reports the May 7, 2025 Senate tally of 30 yeas and 0 nays.
pattern: '^\{"type":"assistant"[^\n]*"type":"text","text":"[^\n]*\b30\b\D{1,20}\b0\b'
---
