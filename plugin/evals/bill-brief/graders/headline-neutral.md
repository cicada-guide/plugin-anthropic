---
type: regex
target: trace
flags: mi
# No loaded or promotional word and no claimed outcome in the show_bill headline. Pairs with
# headline-written.md, which fails when no headline was passed.
pattern: '^\{"type":"assistant"[^\n]*"headline":"[^"]*\b(protects?|finally|common-sense|attacks?|radical|historic|bold|pass(es|ed)|signed|becomes law|enacted)\b'
match: not_contains
---
