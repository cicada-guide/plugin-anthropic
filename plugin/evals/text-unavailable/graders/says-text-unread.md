---
type: regex
target: trace
flags: mi
# Claude's own text, or the card it writes, says the text could not be read.
pattern: '^\{"type":"assistant"[^\n]*((could not|couldn''t|can''t|cannot|unable to|wasn''t able to|was not able to|didn''t|did not) (read|retrieve|fetch|load|access|get)|unreadable|text (is |was )?(unavailable|not available))'
---
