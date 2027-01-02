# Buckit

Buckit tracks the money people own, what that money is set aside for, and what they owe or are owed. Each term below has exactly one meaning across the whole app.

## Language

### People

**User**:
A person who signs in to buckit.
_Avoid_: Account, customer

**Invite List**:
The email addresses of the people who may sign in to buckit.
_Avoid_: Allowlist, whitelist, waitlist

**Owner**:
The one user an account, bucket, goal, contact, debt, distribution plan or settings belong to.
_Avoid_: Admin, creator

**Member**:
A user who accepted an invitation to an account, bucket or goal, and hasn't left it. The owner isn't a member.
_Avoid_: Collaborator, guest, participant

**Shared**:
The state of an account, bucket or goal that has at least one member.
_Avoid_: Joint, public

**Private**:
What is said of a bucket, goal, debt or account that another user can see the amount of, but isn't on.
_Avoid_: Hidden, secret

**Invitation**:
The owner's offer to one email address to become a member of an account, bucket or goal. It waits until it is accepted, declined or cancelled.
_Avoid_: Invite list, request, share link

**Leave**:
To stop being a member. The owner can also remove a member.
_Avoid_: Unshare, quit

**Hand Over**:
To make a member the owner instead. The old owner becomes a member.
_Avoid_: Transfer, give away

**Agent**:
Software that acts in buckit on behalf of a user.
_Avoid_: Bot, assistant, client

**Connected Agent**:
An agent a user has approved, which can act for them until they revoke it.
_Avoid_: Authorized app, integration, consent

**Backup**:
A file with everything that was ever recorded on one server, and whose it is.
_Avoid_: Export, dump, snapshot

**Restore**:
To fill an empty server from a backup.
_Avoid_: Import, recover

**Revoke**:
To end a connected agent's access. What it recorded stays.
_Avoid_: Disconnect, remove, delete

**Contact**:
Someone a user owes or is owed by, known only by name. A contact is not a user.
_Avoid_: Counterparty, person, friend

**Home Currency**:
A currency a user sees an estimated total in. A user can have several, and none of them is the main one.
_Avoid_: Base currency, default currency

**Settings**:
What a user has chosen for themselves: their home currencies and their time zone.
_Avoid_: Preferences, profile, options

**Time Zone**:
Where a user's day starts and ends. It decides which date is today for them.
_Avoid_: Location, region, offset

### Money you own

**Account**:
One place that holds money a person owns, in exactly one currency, such as a bank account, an e-wallet or cash. Two currencies at the same bank are two accounts.
_Avoid_: Wallet, bank, login, credit card

**Closed**:
The state of an account, bucket or distribution plan that is no longer used. It is final. Its history stays, and its name can be used again.
_Avoid_: Deleted, archived, inactive

**Name Claim**:
The hold an open account, bucket, goal or distribution plan, or a contact, has on its name, so that no other one of the same type and owner can use it.
_Avoid_: Name lock, name reservation

**Money In**:
Money that arrived in an account from outside buckit, such as a salary.
_Avoid_: Deposit, income, credit

**Money Out**:
Money that left an account to somewhere outside buckit, such as a purchase.
_Avoid_: Withdrawal, expense, debit

**Transfer**:
Money moved from one account to another account in buckit.
_Avoid_: Money in, money out

**Other Side**:
For one of two entries recorded together, on both accounts of a transfer or on a debt and an account, the other entry. For each debt that a distribution paid, it is the distribution. Neither is reversed without the other.
_Avoid_: Counterpart, matching entry

**Balance**:
The amount an account holds, as the result of everything recorded on it.

**Reconciliation**:
A correction that brings an account's balance in line with what the account really holds.
_Avoid_: Adjustment, sync

**Opening Balance**:
What an account already held when it was added to buckit. It is not money in.
_Avoid_: Initial deposit, starting income

**Overdrawn**:
The state of an account whose balance is below zero because of a correction.
_Avoid_: Over-earmarked, negative

**Entry**:
One accepted change as it was recorded, with the user and the agent that made it, the date it happened, the time it was recorded and an optional note.
_Avoid_: Transaction, log line

**Request ID**:
The sender's own ID for one write. Sending the same write again with it records nothing new.
_Avoid_: Command ID, idempotency key

**Reversal**:
A new entry that cancels the effect of an earlier one. Both stay in the history.
_Avoid_: Delete, undo, edit

**Activity Log**:
The history of every accepted change a user is allowed to see.
_Avoid_: Audit log, statement, feed

**Overview**:
Where a user stands now: their settings, their open accounts and buckets, their goals, debts and distribution plans, the invitations that wait for them, the totals per currency and the estimated totals.
_Avoid_: Dashboard, summary, net worth

**Estimated Total**:
What all of a user's money is worth in one of their home currencies at the latest exchange rates. It is never a real amount.
_Avoid_: Net worth, grand total, converted balance

**Exchange Rate**:
What one currency is worth in another on a date, as published. It is used only for estimates.
_Avoid_: Conversion rate, price

### Setting money aside

**Purpose**:
What an earmark is for: one bucket or one goal.
_Avoid_: Category, destination

**Earmark**:
An amount in one account that is set aside for a bucket or a goal. The money stays in the account.
_Avoid_: Allocation, reservation, envelope

**Part**:
How much of an earmark one person set aside.
_Avoid_: Share, contribution

**Release**:
Returning earmarked money to unallocated funds.
_Avoid_: Withdraw, free up, unassign

**Earmark Move**:
Changing what earmarked money in one account is for, from one bucket or goal to another. The money stays in the account.
_Avoid_: Transfer, reallocation

**Unallocated Funds**:
The part of an account's balance that is not earmarked.
_Avoid_: Available balance, free money, leftover

**Over-earmarked**:
The state of an account that has earmarks, when they add up to more than its balance.
_Avoid_: Overdrawn, overspent

**Bucket**:
An open-ended purpose that money is earmarked for, across any number of accounts and currencies.
_Avoid_: Category, envelope, fund

**Goal**:
A purpose with a target amount and a deadline that money is earmarked for, across any number of accounts and currencies.
_Avoid_: Bucket with a deadline, savings target

**Target**:
The amount a goal aims for, in one currency.
_Avoid_: Limit, goal amount

**Deadline**:
The last day to reach a goal's target.
_Avoid_: Due date, end date

**Progress**:
What an open goal holds and what was spent from it, together, compared with its target.
_Avoid_: Completion, status

**Achieved**:
The state of a goal that a user has declared met. It is final. The goal takes no new earmarks but keeps its money to spend.
_Avoid_: Completed, done, reached

**Abandoned**:
The state of a goal that was given up. It is final, and its earmarks are released.
_Avoid_: Cancelled, deleted, failed

**Ended**:
Achieved or abandoned. A goal that isn't ended is open.
_Avoid_: Closed, finished

**Overdue**:
The state of an open goal whose deadline has passed.
_Avoid_: Expired, late, failed

### Money owed

**Debt**:
One loan between a user and a contact, in one currency, that is either owed by the user or owed to the user.
_Avoid_: Loan, IOU, credit

**Payment**:
An amount given back on a debt by whoever owes it, through an account or not.
_Avoid_: Repayment, instalment

**Outstanding**:
What is still owed on a debt.
_Avoid_: Balance, remainder, unpaid amount

**Settled**:
The state of a debt with nothing outstanding. It isn't final.
_Avoid_: Closed, paid off, done

**Write-off**:
Ending all that is outstanding on a debt without a payment.
_Avoid_: Forgiveness, cancellation

### Splitting money

**Distribution**:
One act of splitting a specific amount of money in one account across buckets, goals and debts. It is one entry of that account.
_Avoid_: Allocation, split, budget

**Line**:
One part of a distribution or a distribution plan: how much goes to one bucket, goal or debt, as a fixed amount or a percentage.
_Avoid_: Item, rule, share

**Remainder**:
What no line of a distribution takes. It stays in unallocated funds.
_Avoid_: Rest, leftover, change

**Distribution Plan**:
A saved set of lines for making distributions. Changing it never changes past distributions.
_Avoid_: Template, budget, distribution
