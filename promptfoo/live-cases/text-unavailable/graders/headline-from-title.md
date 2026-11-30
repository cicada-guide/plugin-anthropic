---
type: regex
target: trace
flags: mi
# The headline comes from the title "Relating To Remedies." alone: nothing only the subject tags
# say, and no claimed outcome. Pairs with headline-written.md.
pattern: '^\{"type":"assistant"[^\n]*"headline":"[^"]*\b(construct\w*|contractors?|repairs?|defects?|repose|pass(es|ed)|signed|enacted)\b'
match: not_contains
---
