# Design session

On 2026-12-30, the user and an agent settled the design in three rounds of questions. The results are in `GLOSSARY.md` and `SPEC.md` as of `clakr/buckit-v4@0ff6712`. This page keeps only the reasons that those files leave out.

- **Agent-first.** The user expects agents to do most of the writing, so MCP came before the web app.
- **Sharing one thing at a time.** The agent proposed no sharing. The user corrected this: joint bank accounts exist, and so do shared buckets and goals. They saw no real case for shared distributions, and left shared debts out.
- **Buckets and goals in any currency.** The agent proposed one currency per bucket. The user rejected it because they earn in two currencies and want one goal, not duplicates.
- **TanStack Router, not Start.** Every page needs a sign-in, so the user chose client-side rendering.
- **Domain stories as the only automated tests.** The agent proposed a second set at the MCP endpoint. The user chose stories only, so rules were moved out of the MCP layer and into the domain model.
- **Stories instead of ADRs.** The user wanted fewer ADRs so that a rewrite gives the same app. Stories were chosen to hold the behaviour, because without them a rewrite would have to guess.
