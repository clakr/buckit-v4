# Hiding an email on GitHub

- On 2026-12-30, the first commits carried a personal email address. The history was rewritten to the GitHub noreply address and force-pushed.
- GitHub still served the old commits by their hash, and the repo's activity page listed the old one.
- With the user's approval, the repo was deleted and recreated. The old hashes then returned "No commit found".
- Lesson: check the commit email **before** the first push of a repo that may become public. This repo's local git config was set to the noreply address.
