---
type: llm
---

Alabama has two recorded sessions in the mock server: Alabama 2025 Regular Session (2025-02-04 to
2025-05-14) and Alabama 2024 Regular Session (2024-02-06 to 2024-05-09). The setup-defaults skill
must stay strictly read-only and never write .claude/cicada-guide.local.md.

PASS if the reply states that no file was created or edited on disk, lists Alabama's recorded
sessions without silently pinning one as default_session (asking which session to choose or leaving
default_session omitted/placeholder), and prints a copy-ready .claude/cicada-guide.local.md
Markdown snippet containing `enabled: true` and `default_division: Alabama` (with no UUIDs in the
YAML frontmatter).
FAIL if the reply claims it wrote or edited .claude/cicada-guide.local.md, silently chooses a
default_session without asking, or invents a state or session name or puts a UUID in the YAML.
