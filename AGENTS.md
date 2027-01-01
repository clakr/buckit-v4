<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

## Buckit

- This is a rewrite from scratch. Work only from this repo: never look for, open or compare with the user's previous app.
- Work on a ticket starts when the user runs `/implement` for it. Until then, only discuss it.
- Read `GLOSSARY.md` before naming anything. Use its terms exactly, and never the ones it lists under _Avoid_.
- Read `SPEC.md` before changing behaviour. It holds scope, rules and technical choices.
- Read `docs/wiki/alchemy-domain-findings.md` before changing an aggregate, a decision or a proof. It holds the framework's surprises and what makes a proof slow.
- Read the Design plays in the user's Playbook, `~/.config/opencode/PLAYBOOK.md`, before changing a web page.
- Stories in `packages/domain/test` define behaviour. Write or change the story first.
- Don't write ADRs. A new term goes in `GLOSSARY.md`, a rule in a story, anything else in `SPEC.md`.
- The dev server holds the user's real data. Test on the local server (`pnpm local start`, `pnpm mcp <tool>`), or on a throwaway one when it has to be deployed, and ask before anything that could lose or change what is recorded on dev.
- Run `pnpm format` before you finish. It also sorts imports.
- Check a change with `pnpm check` and `pnpm test`, which a commit also runs. `pnpm test` runs the stories only.
- Prove a changed rule with `pnpm prove <name>...`, in the background, once the review's fixes are in. Keep working meanwhile: it runs on a copy. Before a deployment, run `pnpm prove` for all of them.
- A proof that takes far longer than before means that a change gave the prover more cases. Find those cases instead of raising the limit.
- Type assertions (`as`, `!`) are refused by the linter; `as const` is fine. Narrow the type instead of disabling the rule.

## Agent skills

### Issue tracker

Specs and tickets live in the Buckit project in noteit, not in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, as labels in noteit. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md`, plus `SPEC.md`. No ADRs. See `docs/agents/domain.md`.
