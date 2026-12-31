# First version tickets

- On 2026-12-30, the spec *Buckit, first version* was published in noteit with 79 user stories.
- On 2026-12-30, the user approved 15 tickets under it, covering accounts, buckets, earmarks, sign-in and the move to real money.
- Goals, debts, distributions, sharing, the activity log and the web app were left without tickets on purpose, to use what the first ones teach.
- The first agent connection was moved up to the second ticket, because agents and Cloudflare working together was the riskiest part.
- On 2026-12-30, two tickets had no blockers: *Open an account and see its balance*, for an agent, and *Set up Cloudflare and Google access*, for the user. No ticket had been started.
- On 2026-12-30, *Open an account and see its balance* was built. The user decided that names match ignoring case and spacing, that an opening date can't be in the future anywhere in the world, and that every current ISO 4217 money currency is allowed.
- In that ticket, the agent made these calls: a name claim is bookkeeping, not an entry, so it carries no user, agent or date. Reusing another user's account ID is refused as already in use, which reveals that the ID exists but not whose it is.
- On 2026-12-30, a separate ticket for setting up shadcn/ui and UI SDK was filed. It waits for the user's preset.
- On 2026-12-30, the user approved three more account rules: names have at most 100 characters, names whose accents are only stored differently are the same, and accounts are listed alphabetically.
- On 2026-12-31, shadcn/ui and UI SDK were set up. As a test, Button was added with the shadcn command line, clicked in a browser and removed again. Unmodified, it passed the repo's strict type check. Of all 62 components, 11 don't, only because of `exactOptionalPropertyTypes`: calendar, combobox, context-menu, drawer, dropdown-menu, menubar, progress, sidebar, slider, spinner and trace. None is installed. On the same day, the user deferred the choice between turning that setting off for the web package and patching each component. Ask them when a page first needs one of these components.
- On 2026-12-31, *Use buckit from a local agent* was built. Claude Code and OpenCode each opened, listed and read an account on the local server and explained a refusal. The user decided that only a whole name matches, with accounts containing the request listed in the refusal. They also chose to keep both agents' connection files in this repo, to protect only true retries with a request ID, and to have every write answer with the thing as it now stands.
