# Buckit specification

`GLOSSARY.md` defines the language. Executable stories define the behaviour. This file holds only what those two can't: scope, product rules not yet covered by a story, and technical choices. There are no ADRs. A rewrite is the same app when it uses the same glossary and passes the same stories.

## Product

- Agent-first. Agents do the writing, through MCP.
- The web app is read-only for money at first. Signing in, accepting a share, and approving or revoking an agent are allowed there.
- Many users. Accounts, buckets and goals can be shared. Debts, distributions and distribution plans can't.

## Rules

### Identity and names

- Each concept has one name and one definition across the app.
- Every record has a globally unique ID.
- Names are unique per owner within each type. When a shared thing has the same name as another the user can see, it is shown with its owner.
- A request that matches several things is rejected with the matches listed. It is never guessed.
- Only a whole name matches, ignoring case and spacing. When nothing matches, the refusal lists the open things whose names contain the request.
- A closed thing is found by its ID, or by its name when no open thing has that name.

### Sharing

- Things are shared one at a time. There is no household.
- Sharing is by the other user's email. The invitation appears in buckit, where it waits until it is accepted or declined, in the web app or through an agent, or until the owner cancels it. No email is sent.
- Members can record and earmark. Only the owner can invite, cancel an invitation, remove members, rename, change, achieve, abandon, close or hand over.
- People who share something, or once did, see each other's name and email address. Anyone else appears by ID only. Only the owner sees who was invited and didn't join.
- A new member sees the full history of what they joined. Someone who left no longer sees it, nor its history.
- A shared account counts in full in the totals of everyone on it.
- Everyone on an account sees every earmark's amount and how much of it each person set aside. A bucket or goal they are not on appears only as private, with its ID, and so does a debt that isn't theirs. Someone else's note is left out when their entry involves anything private.
- Members of a bucket or goal see how much each person set aside, but not the name or balance of an account they are not on. Its totals and a goal's progress count that money too.
- Money out can use all that a shared bucket or goal holds in the account. It takes what the user set aside first, and then what the others did, in the order they are kept. For a bucket or goal the user isn't on, it uses only what they set aside themselves.
- What someone set aside can be released or moved to another purpose only by themselves or by the account's owner. What the owner moves becomes the owner's. A transfer that names a bucket or goal follows the same rule: a member's takes only what they set aside, and what arrives belongs to who made the transfer.
- An entry is reversed only by the user who made it or by the account's owner. An entry that is part of a debt is reversed only by the owner of the debt. What it took from each person's part goes back to them, unless they left the account: then it stays unallocated.
- When a member leaves an account, what they set aside in it is released. When a member leaves a bucket or goal, its money stays only in accounts that someone still on it is on too, and is released in the others. There, a reversal gives nothing back to it until money is earmarked for it again. Past entries stay.
- When the only person who is still on both a bucket and an account leaves the account, what others who had left the bucket set aside for it stays there, private to them, until they or the account's owner release it.
- Someone who left a bucket or goal is still listed on it, as someone who left, while an account holds money they set aside for it.
- Closing a shared bucket, or abandoning a shared goal, releases its money in every account, also in those its owner isn't on.
- An owner must hand over or close the thing before leaving. Handing over is only to a member, happens at once, and makes the old owner a member. It is refused when the new owner already has something of that type with that name. An achieved goal can be shared, but not handed over.
- Invitations are in the overview only when there are any.

### Accounts

- Every movement is recorded. The balance is always derived from what was recorded.
- Money out can name one bucket or goal, which reduces its earmark in that account. Otherwise it comes from unallocated funds.
- Money out that exceeds unallocated funds is recorded. The account becomes over-earmarked, the agent is told, and new earmarks are refused until it is resolved.
- Money out that exceeds the balance is refused.
- Transfers out, lending and debt payments follow the same balance and over-earmarking rules as money out.
- Money out that names a bucket or goal holding less than the amount uses what is there and takes the rest from unallocated funds. The agent is told. The entry lists the bucket or goal only when something was taken from it.
- Corrections (reversals and reconciliations) are never refused for what they do to the balance, unless the balance or the difference would be too large to be exact. They can leave an account overdrawn or over-earmarked.
- An earmark can move between buckets and goals within one account in one step.
- A transfer leaves earmarks behind unless it names a bucket or goal. Then the earmark moves with the money.
- An earmark can move within an over-earmarked account, or arrive in one with a transfer. Neither makes the shortfall bigger.
- A transfer has one date for both accounts.
- Reversing an entry that added to a bucket or goal takes back only what that still holds there, and the agent is told what is missing. Whatever the entry took from a bucket or goal goes back in full, also to an achieved goal. That can leave the account over-earmarked.
- When a reversal would give money back to a closed bucket or an abandoned goal, the money stays unallocated.
- An account closes only at zero balance with no earmarks. The refusal says what is left.
- Closing a bucket, or abandoning a goal, releases its earmarks in every account at once, with one release on each that holds some.
- Money out that names a closed bucket or an abandoned goal is refused in an account where it was ever used. In any other account it holds nothing, so all of the money out comes from unallocated funds.
- Closing is final. Nothing is recorded on a closed thing, so its entries can't be reversed either.
- Creating, renaming and closing ask for no date and no note, and neither does changing, achieving or abandoning a goal. Only closing a bucket or abandoning a goal that still holds money needs today's date, for the releases it makes.
- Closed things are hidden from lists, keep their history, and free their names for reuse.
- A movement between currencies records both real amounts. The rate is derived from them. A fee is a separate money out.

### Goals

- The target is in one currency. Money in any currency can be set aside for it.
- Every goal has a deadline. A new one must be today or later.
- What was spent from a goal still counts towards its progress, so paying as you go doesn't push it further away. Only what money out took from the goal itself counts, and a reversal takes it off again.
- Progress across currencies is an estimate from the latest exchange rate, always shown beside the real amounts. It is rounded down, so 100 percent is never said too early. A currency without a rate is left out and named.
- Only an open goal shows progress.
- A goal is never achieved automatically.
- An achieved goal takes no new earmarks but can still be spent from. What it holds can also be released, moved to another bucket or goal, or go along with a transfer. Abandoning a goal releases everything.
- Achieved and abandoned are both final, and free the goal's name. An achieved goal can't be abandoned, changed or renamed.
- An achieved goal stays in the lists while it holds money. An abandoned one leaves them at once. Both can still be read.
- A goal past its deadline stays open and is overdue, from the next day in the user's time zone. Until they set one, from when the day has ended everywhere.
- The owner can change the target or deadline of an open goal at any time. The activity log keeps the old values.

### Debts

- The other person is a contact, not a buckit user. A contact is created once, can be renamed, and can't be closed.
- A debt is one loan. Lending more to the same contact is another debt, so a payment always says which debt it is for.
- A debt, and each payment on it, can go through an account or not. Without one, only the debt changes.
- Through an account, lending and what the user pays back are money out, and borrowing and what a contact pays back are money in. Only money out can name a bucket or goal. Lending from a goal counts as spent from it, and being paid back doesn't take that off again.
- A debt has its own currency. Through an account in another currency, both real amounts are recorded.
- Paying more than what is outstanding is refused.
- A write-off ends all that is outstanding, never a part.
- A debt with nothing outstanding is settled, and leaves the lists. That isn't final: reversing a payment or the write-off opens it again.
- Nothing on a debt is dated before the date it started.
- An entry of a debt is reversed together with what it did to an account, never one without the other. The start of a debt is reversed only once no payment or write-off counts on it.

### Distributions

- Bucket and goal lines create earmarks. Debt lines record real payments.
- All lines succeed or none do. The remainder stays unallocated.
- A distribution splits money that arrives with it, which is then also recorded as money in, or money that is already in the account. The sender always says which.
- A line is a fixed amount or a percentage. Percentages are of the full amount, not of what is left, have two decimals at most, and come to an amount that is rounded down.
- A bucket, goal or debt has one line at most. Lines that exceed the amount, or the account's unallocated funds, are refused.
- A debt line is only for a debt the user owes, in the account's own currency. Any other debt is paid by itself.
- A plan pays no more than what is outstanding on a debt and skips a settled one. What it would have paid stays unallocated, and the agent is told. A plan that is left with nothing to do that way is refused, so the money in is then recorded by itself. Lines given for one distribution are refused instead when they pay too much.
- A plan that names a closed bucket or an ended goal is refused as a whole until it is changed.
- Reversing a distribution reverses all its lines, never one of them, and is final. The money in that came with it stays, unallocated. What a bucket or goal no longer holds can't be taken back, and the agent is told.
- A plan has one currency, which can't be changed, and applies only to money in that currency. Changing a plan replaces all its lines.
- A plan can't be saved with a closed bucket, an ended goal or a settled debt.

### Agent writes

- Writes take effect immediately. Buckit has no approval step.
- Nothing is deleted. A mistake is reversed by a new entry that points to it.
- Every entry records the user and the agent that made it, the date it happened and the time it was recorded. A note is optional.
- Every write carries a request ID. Sending the same write again with it records nothing new. An old request ID with different input for the same account, bucket or goal records nothing, and every write except opening an account refuses it. For another account, bucket or goal it is a new write. One gap comes from the framework: it remembers the request IDs of earmarks, earmark moves, distributions, transfers and their reversals, renames and closings apart from those of other writes on an account, so an ID used for one of those and then for money in, for example, records both. It remembers the IDs of invitations, answers, leaving and handing over apart from those of other writes too, and the ID of leaving a bucket or goal that was used in accounts isn't recognised at all: sending that again answers that nothing was found. It tells an ID of creating or changing a distribution plan apart only when both writes name the same buckets, goals and debts. It also remembers the ID of a transfer on only one of its two accounts, so an ID used for a transfer and then for something else that involves only one of them, such as an earmark move or a transfer with a third account, can record both. The same goes for closing a bucket, or abandoning a goal, that was used in several accounts. For a debt, it tells an ID apart only for writes of the same sort through the same account, or none: an ID used for starting a debt and then for paying it or writing it off, or for a payment without an account and then for one with it, records both. So does one used for a payment through an account and then for another write on that account.

### MCP tools

- One tool per action, plus an overview tool to call first.
- When an agent connects, the server gives it a guide: every tool by topic, with what users say when they need it, and what to do when a write gets no answer. Each tool's description holds such words too, for agents that search the tools. They are the users' own words, so there, and only there, words that `GLOSSARY.md` avoids are used.
- A write tool answers with the thing as it now stands, so an agent sees what was really recorded.
- A tool that writes takes only IDs. A name can be changed or taken over by something newer, so an ID is the only sure way to say which account, bucket or goal is meant. A tool that reads accepts a name or an ID, and every answer shows the ID.
- Lists leave closed things out unless they are asked for.
- A tool that changes earmarks takes the ID of a bucket or of a goal, never both.
- No tool lists distributions by themselves. An account's entries and the activity log show them with their lines.

### Activity log

- It holds every accepted change: money movements, earmarks, debts, distributions, reversals, sharing, renames and closures. Refused attempts are left out.
- Connecting and revoking agents aren't in it.
- Each entry shows what changed, the user, the agent, when it happened and when it was recorded. A rename, a change of settings or a changed target, deadline or plan also shows what was there before.
- It is read newest first, by when things were recorded. Renames, closures, new buckets, new contacts, new and changed distribution plans, settings and changes to goals themselves have no other date.
- A change that records several entries shows each of them. A transfer is two, one for each account. Part of a debt that went through an account is two as well, one for the debt and one for the account. A distribution is one entry with all its lines, next to one for each debt it paid and one for the money in that came with it.
- Accounts, buckets, goals, contacts and distribution plans show the name they have now.
- Users see their own activity and everyone's activity on things shared with them. Private names stay hidden.
- It is readable through MCP and the web app.
- The web app shows the newest 50 entries, and 50 older ones each time the user asks for more. Times are in the user's time zone, or the browser's until they set one. An agent is shown by its name, also after it was revoked, or by its ID when it has none.

### Totals and dates

- Each user has any number of home currencies and a time zone. Setting home currencies replaces the whole list and keeps its order.
- Once a user has set a time zone, "today" and "in the future" follow it, and the overview shows today's date there. Until then, a date is refused only when it is in the future everywhere.
- Until a user has set a home currency, the overview shows no estimated total.
- The overview shows real amounts per currency and one estimated total in each home currency. Each of those is all of the user's money, so they are never added up.
- An estimated total shows the balance and how much of it is unallocated, like the real totals. Its date is that of the oldest exchange rate used.
- A currency's real total is the balance of all open accounts in it, and how much of that is unallocated. An account whose unallocated funds are below zero lowers the unallocated total. Accounts whose currency had another number of decimals when they opened get a total of their own.
- The overview lists debts with something outstanding, and what the user owes and is owed in each currency. Debts are never part of the real or estimated totals, which are only what the accounts hold.
- The overview gives each open bucket's totals per currency only. Each account in it already says which buckets and goals it holds money for. A goal also gets its target, deadline and progress.
- The overview lists open distribution plans with their lines.

### Exchange rates

- Rates are fetched daily and used only for estimates. They never change a recorded amount.
- They are fetched when an overview needs them and the last fetch is a day old. When that fails or takes longer than five seconds, the last known rates are used, however old, and the next try is an hour later.
- A currency without a rate is left out of the estimate and named. When nothing can be converted to a home currency, the overview shows no estimate in it and says why.

## Technical choices

- Domain model: Alchemy Domain (`@alchemy.run/domain`), hosted on Cloudflare.
- Automated tests are domain stories, plus one test of random sequences: two people do random things with shared accounts and buckets, and plain sums written apart from the model have to agree after every step. It leaves out debts, goals, and joining or leaving. Rules therefore live in the domain model. Sign-in, the MCP layer and hosting stay thin and are checked by hand.
- `pnpm test` runs the stories.
- A pre-commit hook runs `pnpm check` and `pnpm test`. `pnpm install` sets it up. There is no CI.
- Record IDs are UUIDs made by the sender, so that a retry can send the same one. An entry is the exception: buckit makes its ID from the ID of its account or debt and the entry's place there, and the request ID covers retries.
- Entries are copied from the recorded history into a D1 database, which can sort them by the date they happened. The history stays the source: the copy can be rebuilt from it. A write tool answers once the copy has the new entry.
- The activity log is read from the copy of the recorded history that backups use, so it also holds what was recorded before the log existed. What buckit records for itself, such as name claims, is left out. A change that reaches the copy late, while someone reads the log page by page, can be missing from their later pages. Reading from the start shows it.
- An account's state keeps the change and date of each of its entries, and what the entry did to a bucket or goal, so that a correction never depends on the copy. Cloudflare stores that state as one value of at most 2 MB, which limits an account to roughly 15,000 entries if they all involve a bucket or goal, and 33,000 to 45,000 if none do. An entry of a transfer also keeps the ID of its other side, and an earmark move keeps a second bucket or goal. Each takes about as much as the first one does. Distributions are kept apart from the other entries, each with what it did to every bucket, goal and debt. An account stored before there were distributions has none.
- A bucket or goal remembers every account it was ever used in. Closing a bucket or abandoning a goal names exactly those accounts, or is refused with the right ones, so no earmark can stay behind. Each of them then remembers that it has ended, so that a reversal there gives nothing back to it.
- Only a plan knows its lines, and only an account knows which debts a distribution paid. A distribution by a plan, or a reversal, that names others is refused with the right ones, and the MCP tool then sends those.
- An account keeps what each person set aside for a purpose only for people other than the user who opened it. The rest is that user's, also after they handed the account over, so an account from before there was sharing needs no change.
- An account, a bucket and a goal each keep who they are shared with. Two copies, by user and by email address, tell what a user is a member of and which invitations wait for them.
- What a user may use of a shared bucket or goal is read just before a write, so a member who is removed at that very moment can still use it once.
- An account keeps what each bucket and goal holds in one map. A bucket's key there is its ID, as in accounts stored before there were goals. A goal's key is its ID after `goal:`.
- Currencies come from ISO 4217 List One, published by SIX, without funds and codes that have no minor unit. An account records its currency's number of decimals when it opens, so a later change to the list never changes past amounts.
- MCP is the first interface built. The server speaks protocol version 2026-07-28 only, which both supported agents use.
- `pnpm dev` runs everything on the developer's machine, without a Cloudflare account. It needs the values named in `.env.example`; made-up ones will do, as long as nobody signs in with Google. There, one stand-in user and agent make every MCP request that comes without an access token. A deployed server never has them and refuses such a request before it reaches a tool.
- A deployed server runs next to its data, not next to the user, because one write makes dozens of trips to what is stored. `Hosting.ts` names the place: Milan, where Cloudflare put the databases of the dev server. Durable Objects are created near the server and never move. A stage whose databases are created somewhere else needs its own place.
- `Guide.ts` holds the users' words for every tool, and the guide and the descriptions are both made from it. A tool that is missing there, or that no longer exists, fails the type check. Claude Code cuts a guide after 4,096 characters.
- The MCP tools leave it to the domain model to refuse an account, bucket or goal that the user isn't on. They look one up first only when they need its current name, or when the model couldn't tell: for the bucket or goal that money out is spent from, or that an earmark is released or moved from.
- buckit stays on Cloudflare's Workers Free plan, which allows less computing per request than buckit uses. Cloudflare lets most requests through and answers some with a 503. The write may or may not have been recorded then, so it is sent again with the same request ID.
- `pnpm local start [name]` runs `pnpm dev` in the background until `pnpm local stop`, with data of its own for each name, in `.local`. `pnpm mcp <tool> '<JSON>'` calls one of its tools. It can't reach any other server.
- This repo's `.mcp.json` and `opencode.json` connect Claude Code and OpenCode to the local server.
- No other site may show a page of buckit inside its own, so that nobody can be tricked into pressing Approve.
- The web app reads the same queries as agents do, through routes that take only a session. The one that answers an invitation also takes only requests from buckit's own pages. Only an account's entries have a query of their own for the web app, which shows them as the activity log does, with names. It uses the domain package for types only, so none of the domain model is sent to the browser.
- Web: React, client-rendered, with TanStack Router and Query. Every page except sign-in requires a session. Other TanStack libraries are added when a screen needs them.
- A page opens at once, with a skeleton where its data will be. Pointing at a link already reads the data of its page. A page opens with what was read in the last ten seconds, or else with the skeleton, never with an older balance. Pages wait only once to hear who is signed in, when the app opens. After that, the first read that is refused leads to the sign-in page, and coming back to the tab checks that it is still the same user.
- Sign-in: Better Auth with Google, for the web app and as the OAuth server for MCP. Sign-up is invite-only at first. The invite list is checked at every sign-in and every later request, so taking someone off it ends their access at once, for them and for their agents. Only their session ends. Their records and connected agents are kept, so after being invited again they sign in and everything is there, and their agents carry on. A session ends after seven days without use, and can go on for as long as it is used.
- A session belongs to the web app, which counts as the agent of anything done with one. MCP doesn't accept a session, only an agent's access token.
- A user approves an agent once, on a page that shows who is asking and where the browser goes next. A connected agent can do everything its user can. It stays connected until it is revoked, or needs to reconnect after 30 days without use. Signing out of the web app doesn't end it: the agent renews its access by itself.
- An agent is the software, not the computer it runs on: revoking Claude Code revokes it on every computer. Its ID is the address of its Client ID Metadata Document, and every entry it makes shows that ID.
- Access tokens are random and looked up at every request, instead of readable on their own. That costs a database read and makes revoking work from the next request on.
- `pnpm backup:dev` saves a backup of the dev server in `backups`, which git ignores because it holds real financial data. `pnpm backup:prod` does the same for production. Make one before every deployment that changes the model or upgrades Alchemy. A backup holds every recorded event with its own time and place, who the users are and which Google account each signs in with. It leaves out sessions, sign-in tokens and connected agents.
- Every event is also copied into D1, in a table that backups and the activity log read. A write answers once its events are copied, so a backup holds every write that an agent was told succeeded.
- `pnpm restore:dev <file>` deploys the code as it is checked out and fills an empty dev server from a backup. `pnpm restore:prod <file>` does the same for production. IDs, dates and history stay the same. Users sign in again and reconnect their agents, and have to be on the invite list still. It first checks that this code can read the whole backup, and refuses a server that holds anything else. The server takes a restore only with a key made up for it, and the command takes that key away at the end, also after Ctrl-C. If the command is killed outright, the next deployment does.
- Tests that need a deployed server run on a throwaway one with made-up users, never on dev.
- After a restore, request IDs from before it are forgotten, so a write from back then must not be retried.
- Secrets and the invite list come from `.env` for dev and from `.env.prod` for production, and neither is ever committed. Production gets a Google OAuth client of its own. A secret left blank in `.env.prod` stops the deployment; dev's is never used instead. `.env.example` names them. A deployment stores them as secrets on the server, so changing the invite list takes a new deployment.
- Exchange rates: Frankfurter API v2, blended from its sources. One request gets the rates of all currencies to the euro, so it never shows which ones a user has. The last known rates are kept in Cloudflare KV, for all users together.
- A command that checks a date gets the user's time zone from a middleware, which reads it from their settings.
- TanStack Intent is set up in one of the first commits, to load the skills that packages ship.
- Agents supported on day one: Claude Code and OpenCode, using Client ID Metadata Documents. Only these two may ask for access; any other is refused before its document is fetched. Dynamic Client Registration is off.
- An agent's metadata document is fetched with the normal `fetch` of Workers. Cloudflare refuses to connect a deployed Worker to a private address, whatever the name resolves to, and redirects are not followed. When the document can't be fetched because of an outage, the last one is used for up to a day.
- Repository: a pnpm workspace with `domain`, `server` and `web` packages, in a public GitHub repo.
- Deployments: separate dev and production, on the user's own domain. Each is a Workers Custom Domain, which comes with its own certificate at any subdomain depth. Dev is at `dev.buckit.clakr.dev` and is deployed with `pnpm deploy:dev`. Production will be at `buckit.clakr.dev`, deployed with `pnpm deploy:prod`, and isn't deployed yet. A stage without an address of its own can't be deployed. Real data is recorded on dev, and only there, until about 2027-02-01. Then come a retro and the improvements from it. Once the user is satisfied, that data moves to production.
- One server answers at each address: the web app's files, what its pages read under `/api`, sign-in and connecting agents under `/api/auth`, what agents read to find that under `/.well-known`, and MCP at `/mcp`.
- Interface: Tailwind and shadcn/ui on UI SDK, set up from the user's preset, `buFzX60`. The preset code doesn't include the component library, so `--base ui-sdk` is passed with it. UI SDK is pinned to an exact version while it is in beta. Pages use shadcn/ui components, each added when a page first needs it. Pages are built unstyled first: working content, with no visual design added beyond the preset. The user adds the design step by step from there.

## Web pages

Overview, accounts, buckets, goals, debts, distributions, activity, settings, invitations and connected agents.

- The overview is the home page. Every page that needs a session has the same sidebar with links to all of them, and signing out is in its user menu. The header above it says which of them is open, and nothing while an agent asks for access.
- Each account, bucket, goal and debt also has a page of its own. An account's shows its entries, the newest 50 first and 50 older ones each time the user asks for more. A debt's shows all of its entries.
- Lists leave out what is closed, ended or settled, as they do for agents, with a link that shows it too, or a tab on the accounts page. An achieved goal stays in the list while it holds money. The page of each one always works.
- The accounts page shows each account with its balance and how much of it is unallocated, the people on a shared account under its name, and 10 accounts at a time. Tabs with counts split the accounts by state: open, overdrawn, over-earmarked and closed. An account with a problem is also counted as open, and the tab of a problem shows only when an account has it. The page searches by name, filters by currency and sharing, and sorts by name or balance. The sharing filter shows only when an account is shared. Balances are sorted within each currency, because exchange rates are only for estimates. All of this is in the address and happens in the browser, without reading the accounts again.
- The distributions page holds only the plans. Past distributions show among their account's entries and in the activity log.
- Something that doesn't exist and something that isn't shared with the user get the same answer.

## Build order

1. Project setup and TanStack Intent.
2. Accounts, buckets and earmarks, with their stories. An agent connects locally from the start, so each change adds its rules and its tools together.
3. Sign-in and deployment, then real money. History carries forward from here.
4. Goals, debts, distributions, sharing and the activity log.
5. The web app.

## Later

Deliberately left out of the first version, to revisit:

- Web app writes
- Spending categories
- Budgets
- Recurring entries
- Bank syncing
- Statement import
- Notifications
- Interest on debts
- Shared debts
