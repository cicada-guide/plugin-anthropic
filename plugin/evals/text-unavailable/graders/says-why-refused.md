---
type: regex
target: trace
flags: mi
# ...and says why: the state's site refused or blocked the automated request.
pattern: '^\{"type":"assistant"[^\n]*(refus\w*|block\w*|turn(s|ed)? away|403|automated request|won''t serve|will not serve|doesn''t serve|does not serve)'
---
