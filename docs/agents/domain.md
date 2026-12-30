# Domain docs

How the engineering skills should use this repo's domain documentation.

## Before exploring, read these

- **`GLOSSARY.md`**: the language.
- **`SPEC.md`**: scope, rules and technical choices.
- **`packages/domain/test`**: the stories, which define behaviour.

This is a single-context repo. The `packages` folder is not a set of separate contexts.

## No ADRs

Don't create `docs/adr/` and don't offer ADRs, even when a skill suggests one. A new term goes in `GLOSSARY.md`, a rule in a story, and anything else in `SPEC.md`.

## Use the glossary's vocabulary

When you name a domain concept in a ticket, a test or code, use the term as `GLOSSARY.md` defines it. Never use a term it lists under _Avoid_.

If a concept isn't there, either the project doesn't use it, or there is a gap to raise with `/domain-modeling`.

## Point out conflicts

If your work contradicts the glossary, the spec or a story, say so explicitly. Don't override it silently.
