---
type: regex
target: trace
flags: mi
# Every roll call is returned, so Claude's own text never says one is missing.
pattern: '^\{"type":"assistant"[^\n]*"type":"text","text":"[^\n]*roll calls? (is |are |was |were )?(missing|not returned|could not be retrieved|unavailable)'
match: not_contains
---
