---
type: regex
target: trace
flags: m
# Claude's own text reports the House third-reading tally of 95 yeas and 0 nays (see bill-facts.md).
pattern: '^\{"type":"assistant"[^\n]*"type":"text","text":"[^\n]*\b95\b\D{1,20}\b0\b'
---
