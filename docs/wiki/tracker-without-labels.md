# Tracker without labels

- On 2026-12-30, the user chose noteit as the issue tracker instead of GitHub Issues.
- On 2026-12-30, noteit had no labels: no tool read or wrote them. Its guide said sections are never for status.
- On 2026-12-30, the agent decided to put the triage role in the first line of each description. `docs/agents/triage-labels.md` has the mapping as of `clakr/buckit-v4@8414fa5`.
- Known cost: agents can't filter by role, so they open each ready task to read it. The agent suggested adding labels to noteit. The user had not decided on 2026-12-30.
- On 2026-12-31, noteit got labels and the user approved moving to them. Every ticket not yet completed got its role as a label and lost the line. Completed tickets keep the line, because noteit doesn't allow either change on them.
