# Working agreement

- On 2026-12-30, the user said this is a rewrite from scratch and that their previous app must **never** be referenced. Don't look for it, open it or compare with it. Pass this on to every subagent.
- On 2026-12-30, the user made one long-running session the chief of staff. Their routine: run `/implement` before each task and `/compact` after it.
- On 2026-12-30, the user agreed to a build order in which nothing is deployed, and no cloud account is used, without asking first. Creating the public GitHub repo and pushing to it were approved.
- On 2026-12-30, the user chose no ADRs, so that a future rewrite gives the same app. See [Design session](design-session.md).
- The user's global rules, as of 2026-12-30: ask instead of assuming, check facts before asking, say when something is a judgement call, and load the `caveman-commit` skill before writing a commit message.
- On 2026-12-30, the user chose to keep this wiki in the public repo.
- On 2026-12-30, the user called this a crucial preference: everything in the read-only web app starts **unstyled**. Tailwind, shadcn/ui and UI SDK are still the chosen tools, but the user works up to their own design from unstyled pages. Don't add visual design they haven't asked for, and pass this on to every subagent that touches the web app.
- On 2026-12-30, the user said they will generate the shadcn preset themselves on shadcn's website. Setting up shadcn/ui and UI SDK is its own ticket and waits for that preset.
- On 2026-12-30, the user confirmed how this works: plain HTML until shadcn/ui is installed, then shadcn/ui components, still with no styling added. They also had everything bootstrapped in the web app removed. Tailwind went with it and comes back in the shadcn/ui ticket.
- On 2026-12-30, the user said they want buckit deployed only after they have finished shopping for a domain. This replaced the plan to start on `workers.dev`. Work that runs locally carries on meanwhile.
- On 2026-12-31, the user gave their shadcn preset, `buFzX60`, and approved the setup plan. The preset's own global styling (font, colours and Tailwind's reset) is kept, nothing is added beyond it, no component is installed before a page needs it, and UI SDK is pinned to an exact version while it is in beta.
- On 2027-01-01, the user chose the domain and agreed to a dev deployment on their Cloudflare account, as part of *Sign in on a deployed dev server*. That ends the wait for a domain. Production hasn't been agreed to.
- On 2027-01-01, the user said the dev server's address may appear in this repo. They also had the agent add the redirect address in Google's console and test the sign-in in their own browser.
- On 2027-01-01, the user let the agent connect Claude Code and OpenCode on their computer to the dev server and approve them in their own browser, with both connections removed afterwards.
- On 2027-01-01, the user decided to record their real data on the dev server, and only there, until everything is settled, so that no second copy goes stale. This replaced the plan to start with real data on production. Agents test on the local server only.
- On 2027-01-01, the user made ID-only closing the default. They also started a **Playbook**, kept outside this repo, for lessons they carry from one app to the next.
- On 2027-01-01, the user had the dev server wiped before putting real data on it. Nothing recorded there from then on is a test.
