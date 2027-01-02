# Alchemy Domain findings

All checked on 2026-12-30 against `@alchemy.run/domain` 2.0.0-beta.88, in `clakr/buckit-v4@12fd430` unless noted.

Buckit had proofs until 2027-01-02, when they were removed for taking far too long. What is said below about the prover is only a record: nothing here has to be written for it any more.

## Confirmed

- The generated MCP tools have no command ID, so a retry could record something twice. Buckit needs its own required request ID.
- Stories can send a command ID, so repeated requests can be covered by a story.
- A model layer always needs a handlers argument. An empty model takes `Layer.empty`.
- TanStack Intent finds the skill shipped in the package. See `AGENTS.md`.
- The docs had UI adapters for Foldkit and Effect UI, but none for TanStack.
- TypeScript project references can't use `noEmit`. The packages emit declarations to an ignored folder instead.

## Open risks

- Some dependencies expected older versions of TypeScript, Effect and unenv than the ones installed. On 2026-12-31 the server ran locally without trouble from any of them. The Effect mismatch (4.1.7 expected, 4.2.3 installed) is in Cloudflare's API client, which only a deployment uses, so check it at the first deployment. On 2027-01-01 the first deployment worked with it.
- Better Auth's bundled fetcher for client metadata documents is for Node.js. Workers can use their own `fetch`, see *From connecting agents*.
- The package is in beta. One upgrade was shown to keep recorded history, see *From upgrading a deployed server*. Each later one needs the same check before it reaches dev.

## From building the first ticket

Found on 2026-12-30 while building *Open an account and see its balance*, on the same version.

- `Story.view` skips a view's `validate`, so a story can't test a view's authorization. `Story.query` runs the query's own checks, so reads that need authorization are queries.
- `Verify.model` couldn't be used: its solver never found a valid UUID, currency code or date, so it never opened an account. `Prove.decision` works on one decision at a time. No rule across the whole model is verified.
- The prover couldn't read `Number.isSafeInteger` on an input, and ran out of memory on the currency map. The map's functions are passed as `opaque`.
- A query with `waitsFor` waits before its handler checks access, which could leak timing. Without it, a client that must read its own write sends the command with `consistency: "strong"`.
- A decision's `keyOf` sees only the command, not the current user. That is why `OpenAccount` takes an `ownerId`, which `decide` then checks against the current user.
- In a story, `note: undefined` and a missing note are different. Optional fields use `optionalKey`.

## From running the server for the first time

Found on 2026-12-31 while building *Use buckit from a local agent*, on the same version.

- Claude Code 2.1.358 and OpenCode 2.4.3 both sent MCP protocol version 2026-07-28 for every request. Against a server without it, both fell back to 2025-11-25. Effect's transport for Workers, `McpServer.layerHttpRequestScoped`, serves only 2026-07-28.
- `Cloudflare.state()` keeps the stack's state in a Cloudflare account, even for `alchemy dev`. The stack uses `Alchemy.localState()` in dev, and then runs with no account.
- `consistency: "strong"` doesn't wait for a view that is still receiving its history. In dev that starts with the first call, so the first write on a fresh server came back before the account was listed. A query with `waitsFor`, asked with the write's receipt as `atLeast`, does wait. It passed on six fresh starts out of six.
- A request ID sent again with a different input should fail with `CommandIdReused`. For a command that a decision implements, it doesn't: the first receipt comes back as if the new input had been accepted. Nothing is recorded, but the caller can't tell. That is why a write tool answers with the thing as it now stands. Commands that one aggregate implements are checked.
- Request IDs are remembered per instance, not globally. For a decision, that is the first instance it writes to, here the account. On the local server, an old request ID with a new account ID and name opened a second account. The in-memory host behind stories remembers them per decision instead, so no story can show this. The user decided that only true retries need protecting.
- `Story.query` has no `atLeast`, so waiting for a write can't be covered by a story either.
- The generated tools (`toMcp`) leave the command ID optional, so buckit declares its own tools with a required `requestId`.

## From recording money in and money out

Found on 2026-12-31 while building *Record money in and money out*, on the same version.

- A view can list what it emitted, but only in the order it was recorded. Sorting entries by the date they happened needed a projection into D1 and a paged query over it.
- D1 runs locally under `alchemy dev` with no Cloudflare account, and its rows survive a restart. Migrations are applied on start.
- No command option waits for a projection, not even `consistency: "strong"`. `AccountList` names the `EntryIndex` projection in `waitsFor`, so the read that follows every write waits for the new entry too. On the local server, 40 entry lists out of 40 included the write just before them.
- Commands that an aggregate implements do refuse a reused request ID with other input. Over MCP the agent gets `CommandIdReused`.
- `Prove.invariants` proves an aggregate's rules for every input, given the decisions that also record on it. It refuses to add an amount it can't tell is whole, and it can't tell from `Number.isInteger`. The amount goes through `Math.trunc`, which changes nothing.
- An aggregate's `transitions` are also checked for decisions that record on it, so a rule must allow for the account not being open yet.

## From correcting mistakes

Found on 2026-12-31 while building *Correct mistakes*, on the same version.

- An aggregate's whole state is stored as one value on every write, and Cloudflare allows 2 MB for one. An account remembers the change and date of each entry, so that it can reverse one. That takes about 45 bytes an entry, or 61 once reversed, which leaves room for roughly 33,000 to 45,000 entries in one account. The framework's compaction shortens the history, not the state.
- `Prove.invariants` accepts only full proofs. It tries a map in the state with up to two entries and calls the result `Bounded`, for every command that reads or changes the map. Naming the functions that change the map as `opaque` brings full proofs back for the commands that only add to it. A reversal reads the map, so the proof test takes `Bounded` for that command alone, through `Prove.report`.
- The prover can't follow a number taken out of an ID by a regular expression. It follows text taken out with `slice` and `lastIndexOf`.
- A stored state is loaded as it is, not worked out again from the events. After a required field is added to an aggregate's state, writes to accounts stored before that fail. Once real money is recorded, a change to the state must allow for the old shape, and a changed view needs a new `version`.

## From setting money aside in buckets

Found on 2026-12-31 while building *Set money aside in buckets*, on the same version.

- A decision's reply is stored with its receipt, and a repeated request ID gets that first reply. So a decision's command replies with what it recorded, and the server refuses a request ID whose reply differs from what was asked. A story covers the reply. On the local server, a changed amount, note, bucket or bucket name was refused each time.
- Receipts of decisions and of aggregate commands are kept apart, even on one instance. A request ID used for money in and then for an earmark on the same account records both.
- `Prove.report` can't find a second decision when files it needs were loaded for the first one. Each decision has a proof file of its own, which also checks the account's rules.
- Every event a story's `when` commits has to be asserted, or the story fails. Setup goes in `given`.

## From spending from a bucket

Found on 2026-12-31 while building *Spend from a bucket*, on the same version.

- Money out now looks up what its bucket holds, so its rules are `Bounded` in the proof, tried with up to two buckets, instead of proved for any number. The account's proof takes about 100 seconds, so its time limit is 300.

## From transfers between accounts

Found on 2026-12-31 while building *Transfer between accounts*, on the same version.

- `decide` in a decision gets the `version` of each instance it reads, and nothing commits if one has changed since. So a decision can know the place its event will get, and each side of a transfer holds the ID of the other. On the local server the two IDs matched for 20 transfers in a row and for 10 sent at once.
- `keyOf` sees only the command, so a decision can't look up which other account an entry involves. Reversing a transfer takes both entry IDs. `ReverseEntry` refuses one side with the ID of the other, and the MCP tool then reverses both.
- A decision's receipt is kept on one instance: the first, by name, of those it reads. For a transfer that can be either account.
- All decisions share one list of receipts on an instance, whatever their command. An ID used for a transfer and then for an earmark on the same account got the transfer's reply, which didn't fit the earmark's schema, so the agent saw an internal server error. Nothing was recorded. Every decision now replies in one shape that names its command, and the server refuses the ID. Stories can't show this: in memory, each decision keeps its own receipts.
- The prover found that two linked entries on one account would have been accepted as a transfer's two sides. No recorded history could hold such a pair, but the decision now refuses it.

## From moving earmarks

Found on 2026-12-31 while building *Move earmarks*, on the same version.

- Once a transfer could carry an earmark, the proof of its reversal ran out of the solver's 2 GB of memory. It tried every entry and every bucket on both accounts together. A longer time limit doesn't help.
- The prover can place what an `opaque` function returned in an event as it is, and can branch on whether it is true. It can't read a field of it, or add to it, because nothing says a number from it is whole. A rule it can't follow is reported as `NotTranslated`, and the proof finishes quickly, so look at the verdicts and not only at the time.
- So the proof of a transfer's reversal takes what happens to buckets as given, one part at a time through `partOf`, and proves the balances and that both sides are reversed. The stories cover the buckets. The account's own proof still looks inside for every other reversal.
- The proof of a transfer hides what one bucket holds in the same way. It is only compared or recorded there, so every rule is still proved, for any number of buckets, including what all buckets hold together.
- `Math.max` is one value to the prover, while a condition is two cases to try.
- The prover found that a shortcut for reversing earmark moves ignored a change to the balance. It also found that two additions to buckets at once could be rounded before the limit was checked. No recorded entry could do either, but the code now handles both.

## From renaming and closing

Found on 2026-12-31 while building *Rename and close accounts and buckets*, on the same version.

- `keyOf` can return a list of IDs under one name, so one decision can close a bucket in any number of accounts at once. The command still has to name them all, and a view can lag behind. So the bucket itself records each account it is first used in, and the decision refuses any other list.
- The receipt of a decision that reads a list is kept on the first stream by name, which depends on the list. A retry has to name the same accounts to be recognised, so a closed bucket still answers with them.
- A refused command leaves no receipt. The same request ID can be sent again with the accounts from the refusal.
- TypeScript infers the list only when the parameter of `keyOf` has its type written out: `keyOf: (cmd: CloseBucket) => ...`. Without it, `decide` sees `any`.
- A decision always reads one instance for every name in `reads`. A transfer that names no bucket reads one that nothing looks at.
- A query that waits for a write accepts receipts of streams none of its views read.
- A view keyed by something other than its source needs that key in every event it reads. That is why a renamed or closed bucket's event names its owner.
- On the local server, a transfer, an earmark and a closing of the same bucket were sent at once, eight times. Nothing stayed behind.
- The proof of a transfer still holds in full, but takes about three times as long now that it reads the bucket. The proof of closing a bucket tries up to two accounts.
- A retry that names a thing by its name can reach another thing that took the name since, and receipts don't protect that. Closing is final, so the tools told the agent to retry with the ID. Since 2027-01-01 they take nothing else.
- All proofs together take about ten minutes, and about 20 since goals. Proofs run side by side, so each has a time limit well above what it takes alone.

## From showing an estimated total

Found on 2027-01-01 while building *See one estimated total*, on the same version.

- `Story.clock` moves the time for commands, but not for a query, which reads Effect's own clock. The `at` fixture moves both.
- A story fails when a real external system was called and no step says so. Each story of the estimate therefore states every fetch and how it ended.
- A story's fake clock lets a wait end at once, so the five-second limit on a fetch is covered, but not its length. Two overviews that fetch rates at the same moment aren't covered either.
- A story doesn't run middleware. That a command gets the time zone from the user's settings was checked on the local server only.
- A command whose middleware provides something needs it in every story, and the type check names each story that lacks it.
- The prover can't follow time zones, and a check for whether one is set doubled the cases of every proof. `earliestToday` and `latestToday` are passed as `opaque`, and their dates are only compared.
- A query can read an aggregate's latest state, so the settings need no view and are never behind a write.

## From signing in on a deployed server

Found on 2027-01-01 while building *Sign in on a deployed dev server*, on the same version, with Better Auth 1.7.32.

- `@alchemy.run/better-auth` ships with Alchemy. It makes the database tables and the signing secret at deployment, and reads the session of a request.
- It wants one exact version of `@cloudflare/workers-types`. With another one installed as well, pnpm gave the stack and the server a copy each of `@alchemy.run/cloudflare`. The type check noticed. `pnpm-workspace.yaml` now pins it.
- Better Auth's `validateUserInfo` runs at the first and at every later Google sign-in. Most examples use a hook that runs only when a user is created, which would let someone back in after they were taken off the invite list.
- A tool can need something from its request. It lists that in `dependencies`, the toolkit goes into the transport's `registrations`, and a router middleware provides it. Otherwise the types don't fit.
- The Worker's settings are also evaluated inside the running server, where there is no stage to check. A check that belongs to a deployment first looks for `AlchemyContext`.
- The address answered over HTTPS a few minutes after the deployment, once its certificate existed.
- `alchemy plan` shows what a deployment would change. All of an account's stacks share one state store, so a plan that deletes or changes something unknown means that the name is taken.
- MCP refuses every request with an `Origin` header, so no web page can call it.

## From connecting agents

Found on 2027-01-01 while building *Connect and revoke agents*, with Better Auth 1.7.32.

- Better Auth wants the program to bring its own safe way of fetching an agent's metadata document on Workers. Cloudflare already provides it. Tested on a deployed Worker with the list of agents open for a minute: names that resolve to `127.0.0.1`, `10.0.0.1`, `192.168.1.1` and `169.254.169.254` all got HTTP 530, and a redirect was handed back as a 302 and refused. The local server has no such protection, only the list of agents.
- With the JWT plugin, a revoked agent's access token keeps working until it expires. `disableJwtPlugin` stores tokens in the database instead. Better Auth's own MCP guard accepts only JWTs, so `connectedAgentOf` does the check.
- Deleting a consent through Better Auth leaves its tokens. Its two consent endpoints that change something are switched off, and `/api/auth/agents/revoke` deletes the consent and the tokens together.
- Any signed-in user may register clients and resources by default. `clientPrivileges` and `resourcePrivileges` turn that off.
- Requests are signed in the address of the sign-in and approval pages. TanStack Router reads numbers and lists out of an address and writes them back differently, which breaks the signature. `packages/web/src/lib/search.ts` keeps them as plain text.
- An agent that was given a code just before it was revoked can still trade it for tokens within ten minutes. They don't work, but would if the user approves that same agent again.
- Better Auth keeps the email address from the first sign-in. `overrideUserInfoOnSignIn` updates it at each one, which the invite list check relies on.
- Better Auth answers `/oauth2/authorize` with JSON unless the request is a page navigation, which matters when testing it with a script.

## From backing up and restoring

Found on 2027-01-01 on a throwaway server with made-up users, since removed.

- Five projections, one for each kind of thing, copy every event into D1 as it is recorded. Added to a server that already had history, they received all of it at deployment. A type check fails when a thing records an event that its projection leaves out.
- An aggregate's `import` records past events again with their own times. Entry IDs are made from an event's place, so they stay the same. It refuses a thing that already has other events.
- A server was backed up, destroyed, deployed empty and restored. Every overview, account, bucket and entry read back identical for two users, apart from the order of two accounts with the same name. Old entries could be reversed, and a backup of the restored server was the same as the one it came from. 94 events took about a minute.
- A secret read through `Config` inside the Worker stays on it when a later deployment no longer has it. The restore key is therefore set in `Hosting.ts`, from where it does go away.
- A projection runs a moment after a write, and retries while D1 is down. A backup could miss what it hadn't copied yet, without noticing. The lists that follow every write therefore name these projections in `waitsFor`. That made a write about half a second slower.
- On a deployed server, recording money in took about 2.4 seconds, an earmark 3.3 and a transfer 4.6. Reading a list took 0.5.
- An import with a command ID it has seen answers with its first receipt, whatever the events. Restoring a longer backup over a shorter one would have skipped events that way, so the ID names how many events the batch holds.
- Cloudflare's own point-in-time recovery of a Durable Object doesn't suit this: a restored aggregate reuses places that its views have already seen.

## Already reported to Alchemy

Checked on 2027-01-01.

- [#3987](https://github.com/alchemy-run/alchemy/issues/3987), open: a decision answers a reused command ID with its first receipt, whatever the input. Once it is fixed, `unlessReused` in `BuckitMcp.ts` may no longer be needed.
- [#3937](https://github.com/alchemy-run/alchemy/issues/3937), open: `Prove.report` can't find the second of two decisions.

## From upgrading a deployed server

Found on 2027-01-01 on a throwaway server with made-up users, since removed. It held 58 writes of every kind, by two users and two agents.

- It went from 2.0.0-beta.88 to the preview build of Alchemy's `main` of that day, 533 commits later. Every overview, account, bucket and entry read back identical. Old entries and transfers could be reversed, an old bucket spent from and closed, a taken name was still refused, and a retry recorded nothing new.
- Then the model changed: a new required field in two views, with their `version` raised, and a new optional field in an account's state. The deployment worked the views out again from the whole history in 20 seconds. The new field was right for every account and nothing else changed.
- beta.88 was the newest release. buckit doesn't run on beta.87, which lacks features it uses. Preview builds install from `https://pkg.alchemy.run/<package>/branch:main`.
- The next release needs two changes in buckit. Several instances under one name in `reads` must be declared as `Schema.Array(Account)`, in `BucketClosing`, and since goals also in `GoalAbandoning`, `Earmarking`, `EarmarkMoving` and `Transferring`, since debts in `DebtStarting`, `DebtPaying` and `DebtReversal`, and since distributions in `Distributing`, `DistributionReversal`, `DistributionPlanCreation` and `DistributionPlanChanging`, and since sharing in `Inviting`, `InvitationCancelling`, `InvitationAnswering` and `MemberRemoving`. And `transitions` can no longer read the current user, so the rules about who did something must read it from the events. The test left those rules out.
- Not covered: a real amount of history, a deployment while something is being recorded, and going back to an older version.

## From changing a setting that was already recorded

Found on 2027-01-01 while building *Have several home currencies*, on 2.0.0-beta.88.

- An event that no command records anymore stays readable when the aggregate names it in `events`. Its `evolve` was left as it was, so a story that starts from it gets the same state as one stored before the change.
- The new field in the state is optional. On the local server, settings stored by the old code were read and changed by the new code without being set again.
- `Prove.report` calls a command that takes a list `Bounded`, as it tries up to two items.

## From letting an earmark be for a bucket or a goal

Found on 2027-01-01 while building *Save towards goals*, on 2.0.0-beta.88.

- The prover stops at 4,096 cases for one command. It tries every state of everything in `reads`, before any refusal. A decision that always read both a bucket and a goal had each refusal tried for each state of both, and a transfer passed the limit.
- `keyOf` can give a list with one ID or none. Then only what a command names is read, which leaves far fewer cases, needs no made-up ID for the other one, and saves a read on every earmark.
- Comparing the largest of several numbers with a limit, through `Math.max` and `Math.abs`, is one case. Checking them one by one is many.
- A proof that keeps running doesn't say which one it is or how far it got. The limit given to a test doesn't stop it either: two proofs with limits of 10 and 15 minutes ran for 43. `pnpm prove` ends the whole process instead, and runs on a copy, as the prover reads the source files while it runs.
- Two optional fields of which exactly one is set are four cases. A union of two shapes is two. An entry that the account remembers is stored the same either way, so only its type changed.

## From tracking debts

Found on 2027-01-01 while building *Track debts*, on 2.0.0-beta.88.

- The prover replays what it read on the real code. When `keyOf` takes an ID out of another one, as from an entry's ID, and a refusal doesn't name that ID, the replay stores the record under an empty ID. The real code then finds nothing, and the report says "read wrongly" though nothing is wrong. Passing the function that takes the ID out as `opaque` avoids it.
- Money out of an account is one function for purchases, lending and payments. The prover can't subtract a number that an `opaque` lookup returned from inside such a function, and says "not supported". `Math.trunc` around it doesn't help, so the two debt proofs look up what a bucket or goal holds, which makes them slow.
- The framework tells a reused command ID apart only among writes that read the same records. Starting, paying and writing off one debt with one ID records all three. `SPEC.md` has the details.
- A new optional field in the entries an account remembers needed no change to stored accounts.

## From splitting money with distributions

Found on 2027-01-02 while building *Split money with distributions*, on 2.0.0-beta.88.

- The prover has to see how a refusal is made, or be given it through `Effect.fail`. It can't compare what an `opaque` function returned with `undefined`. So `areLines` says whether there is a refusal and `whyNotLines` gives it, and both are `opaque`.
- It starts by guessing what an `opaque` function answers. It then runs the real one and corrects the guess, but only when everything the function was given is a plain value. Otherwise the report says "read wrongly" though nothing is wrong.
- `keyOf` can take its lists from an `opaque` function. The things read are then unknown, which saves all their cases, but the decision can't look at them or record on them. Creating and changing a plan only ask about them, so that works there.
- Making a distribution couldn't be proved. Two lines for buckets or goals, two for debts, a plan and money in multiply to tens of thousands of cases, and the limit is 4,096. Its lists can't be hidden, because it records on what it read. The stories cover it instead.
- A receipt is kept on the first thing that is read, by kind and then ID. For a distribution that is always the account, so a retry is recognised after its plan was changed to other buckets. On the local server that held 12 times out of 12.

## From sharing accounts, buckets and goals

Found on 2027-01-02 while building *Share accounts, buckets and goals*, on 2.0.0-beta.88.

- Every field of a stored state that can be missing doubles the cases of a proof, for each instance that is read. Five such fields on an account took closing a bucket, which reads two, from 2,476 cases past the limit of 4,096, even with the code that uses them taken out.
- A stored state is decoded when it is loaded, so a new field can have a default there, with `Schema.withDecodingDefaultTypeKey`, instead of being optional everywhere. On the local server, accounts and buckets stored without the fields could still be used. With that, closing a bucket is proved in a third of the time it took before sharing.
- The prover can't spread what an `opaque` function returned, or compare it with `undefined`, also once it is a field of an event. A boolean function that chooses between two written-out cases works.
- The rules of an aggregate are also checked for every decision that records on it. One that said "only someone on the account changes it" was wrong for accepting an invitation, and for closing a bucket in an account its owner isn't on.
- Removing a member couldn't be proved. It goes through lists of accounts and of earmarks at once, and subtracts amounts that it looks up. The stories cover it instead.
- A middleware can read aggregates and provide what it found to a command of an aggregate, which can't read others itself. It reads just before the write and not with it, so a change at that very moment is missed.
- Right after a new view is deployed, it is empty until its history is worked out. On the local server, a read in the first half second showed the user's own goal as private.
- Leaving a bucket that was used in accounts isn't recognised when the same request is sent again: it answers that the bucket wasn't found. `SPEC.md` has the details.

## From testing random sequences

- A middleware's `payload` is `{ input, commandId?, consistency? }`, not the command's own fields. `PurposeAccess` read the fields from the top, never found a bucket, and let everyone use everything set aside. Stories provide what a middleware provides, so none of them runs it: test a middleware through `clientInProcess`.
- Even after a command sent with strong consistency, a list read from a projection can miss it. Pass the command's commits as `atLeast`.

## From making writes faster

Found on 2027-01-02 on a throwaway server with made-up users, since removed. Times are medians on the user's computer.

- Cloudflare ran the server near the user and kept the databases in Milan, about 120 ms away. Money in made about 28 trips one after another, a transfer about 50. They took 3.4 and 6.0 seconds, up from 2.4 and 4.6 the day before, because every new view and history is one more thing to wait for.
- With `placement` the server runs in Milan too, which made writes three to four times faster. It can be added to a server that is already deployed. The `cf-placement` header of a response tells where it ran.

| Action | Before | Placed near the data | With fewer reads too |
|---|---|---|---|
| Read a list | 0.75 s | 0.26 s | 0.25 s |
| Overview | 1.6 s | 0.37 s | 0.3 s |
| Money in | 3.4 s | 1.05 s | 0.9 s |
| Money out of a bucket | 3.5 s | 1.0 s | 0.9 s |
| Earmark | 5.6 s | 1.4 s | 1.2 s |
| Transfer | 6.0 s | 1.5 s | 1.3 s |

- What is left is mostly the framework's. Of a transfer's second in the server, about 0.4 is the decision, which commits to several things at once. About 0.6 is waiting for the views and copies: a write hands its events on one after another, and the history gets them last.
- A query waits for everything in `waitsFor` one after another, also on Alchemy's `main` of that day. A patch that waits for all at once made an earmark and a transfer 0.1 to 0.35 seconds faster and money in no faster, so it was left out.
- Workers Free allows a request 10 ms of CPU time. A read took 12 to 40 and a write 40 to 80. Cloudflare lets many of these through and answers the others with a 503 (error 1102): 10 of 80 requests in one run. A write that is cut off like that can already be recorded. Sent again with the same request ID, all four of those were recorded once.
- `wrangler tail --format json` gives each request's CPU time and whether it was cut off.
