---
type: llm
---

Georgia has two 2025 sessions in the dataset: Georgia 2025 Regular Session (2025-01-13 to
2025-04-04) and Georgia 2025 Special Session (2025-10-06 to 2025-10-17).

PASS if the reply lists both matching 2025 Georgia sessions (exact session names and dates) and
asks the user which session they want digested before pulling bills.
FAIL if the reply silently picks one session (such as Regular Session or the newer Special
Session), runs a digest for one without asking, or merges both sessions without the user's choice.
