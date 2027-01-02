import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountIsClosed } from "../src/Account/AccountIsClosed.rejection.ts";
import { AccountList } from "../src/Account/AccountList.query.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { AccountClosed, CloseAccount } from "../src/Account/CloseAccount.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "../src/Account/RecordMoneyIn.command.ts";
import { RenameAccount } from "../src/Account/RenameAccount.command.ts";
import { SeveralAccountsMatch } from "../src/Account/SeveralAccountsMatch.rejection.ts";
import { BucketList } from "../src/Bucket/BucketList.query.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalList } from "../src/Goal/GoalList.query.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import { AnswerInvitation } from "../src/Sharing/AnswerInvitation.command.ts";
import { CancelInvitation } from "../src/Sharing/CancelInvitation.command.ts";
import { InvitationCancelled } from "../src/Sharing/InvitationCancelled.event.ts";
import { InvitationDeclined } from "../src/Sharing/InvitationDeclined.event.ts";
import { InvitationList } from "../src/Sharing/InvitationList.query.ts";
import { InvitationNotFound } from "../src/Sharing/InvitationNotFound.rejection.ts";
import {
  AlreadyInvited,
  AlreadyMember,
  InvalidEmail,
  InviteMember,
  OwnEmail,
} from "../src/Sharing/InviteMember.command.ts";
import { MemberInvited } from "../src/Sharing/MemberInvited.event.ts";
import { MemberJoined } from "../src/Sharing/MemberJoined.event.ts";
import { NotOneThing } from "../src/Sharing/NotOneThing.rejection.ts";
import {
  agent,
  ana,
  ben,
  created,
  createdGoal,
  given,
  givenBucket,
  givenGoal,
  handlers,
  house,
  listed,
  opened,
  savings,
  tithes,
} from "./fixtures.ts";
import {
  anaAsks,
  anaIs,
  benAsks,
  benIs,
  bensAccount,
  bensEmail,
  calsEmail,
  givenSharedSavings,
  givenSharedTithes,
  joined,
} from "./sharing.ts";

const story = Story.make(Buckit, { layer: handlers });
const accountId = savings.id;
const bucketId = tithes.id;
const goalId = house.id;
const byAna = { userId: ana, agentId: agent };
const byBen = { userId: ben, agentId: agent };

const people = [
  { ...anaIs, role: "owner" },
  { ...benIs, role: "member" },
] as const;
const sharedSavings = {
  ...listed,
  people,
};
const invited = new MemberInvited({ accountId, email: bensEmail, ...byAna });
const givenSavings = given(savings, new AccountOpened(opened));
const givenInvitation = [...givenSavings, Story.given(savings, invited)] as const;

it.effect("an invitation waits for the person with that email address, who sees nothing yet", () =>
  story(
    ...givenSavings,
    ...anaAsks,
    Story.when(new InviteMember({ accountId, email: " Ben@Example.com " })),
    Story.replied({ command: "InviteMember", input: { accountId, email: bensEmail } }),
    Story.then(savings, invited),
    Story.query(AccountList, {}, [{ ...listed, invited: [bensEmail] }]),
    Story.query(InvitationList, {}, []),
    ...benAsks,
    Story.query(InvitationList, {}, [{ accountId, name: "BPI Savings", owner: anaIs }]),
    Story.query(Overview, {}, ({ invitations }) => {
      expect(invitations).toEqual([{ accountId, name: "BPI Savings", owner: anaIs }]);
    }),
    Story.query(AccountList, {}, []),
    Story.when(new RecordMoneyIn({ accountId, amount: 1_000, date: "2026-01-15" })),
    Story.rejected(new AccountNotFound({ account: accountId, similar: [] })),
  ),
);

it.effect("once accepted, both see the account with its people", () =>
  story(
    ...givenInvitation,
    ...benAsks,
    Story.when(new AnswerInvitation({ accountId, accept: true })),
    Story.replied({ command: "AnswerInvitation", input: { accountId, accept: "true" } }),
    Story.then(savings, new MemberJoined({ accountId, email: bensEmail, ...byBen })),
    Story.query(InvitationList, {}, []),
    Story.query(AccountList, {}, [sharedSavings]),
    ...anaAsks,
    Story.query(AccountList, {}, [sharedSavings]),
  ),
);

it.effect("a declined invitation is gone, and the person can be invited again", () =>
  story(
    ...givenInvitation,
    ...benAsks,
    Story.when(new AnswerInvitation({ accountId, accept: false })),
    Story.then(savings, new InvitationDeclined({ accountId, email: bensEmail, ...byBen })),
    Story.query(InvitationList, {}, []),
    Story.query(AccountList, {}, []),
    ...anaAsks,
    Story.when(new InviteMember({ accountId, email: bensEmail })),
    Story.then(savings, invited),
  ),
);

it.effect("the owner can cancel an invitation, which can then not be accepted", () =>
  story(
    ...givenInvitation,
    ...anaAsks,
    Story.when(new CancelInvitation({ accountId, email: "BEN@example.com" })),
    Story.replied({ command: "CancelInvitation", input: { accountId, email: bensEmail } }),
    Story.then(savings, new InvitationCancelled({ accountId, email: bensEmail, ...byAna })),
    ...benAsks,
    Story.query(InvitationList, {}, []),
    Story.when(new AnswerInvitation({ accountId, accept: true })),
    Story.rejected(new InvitationNotFound()),
  ),
);

it.effect("only an invitation that exists can be cancelled", () =>
  story(
    ...givenInvitation,
    ...anaAsks,
    Story.when(new CancelInvitation({ accountId, email: calsEmail })),
    Story.rejected(new InvitationNotFound()),
  ),
);

it.effect("a bucket and a goal are shared the same way, each by itself", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...anaAsks,
    Story.when(new InviteMember({ bucketId, email: bensEmail })),
    Story.then(tithes, new MemberInvited({ bucketId, email: bensEmail, ...byAna })),
    Story.when(new InviteMember({ goalId, email: bensEmail })),
    Story.then(house, new MemberInvited({ goalId, email: bensEmail, ...byAna })),
    ...benAsks,
    Story.query(InvitationList, {}, [
      { bucketId, name: "Tithes", owner: anaIs },
      { goalId, name: "House", owner: anaIs },
    ]),
    Story.when(new AnswerInvitation({ bucketId, accept: true })),
    Story.then(tithes, new MemberJoined({ bucketId, email: bensEmail, ...byBen })),
    Story.query(BucketList, {}, ([bucket]) => {
      expect(bucket?.people).toEqual(people.map((person) => ({ ...person, setAside: [] })));
    }),
    Story.query(GoalList, {}, []),
    Story.when(new AnswerInvitation({ goalId, accept: true })),
    Story.then(house, new MemberJoined({ goalId, email: bensEmail, ...byBen })),
    Story.query(GoalList, {}, ([goal]) => {
      expect(goal?.name).toBe("House");
    }),
  ),
);

for (const [what, command, refusal] of [
  ["nothing", new InviteMember({ email: bensEmail }), new NotOneThing()],
  ["two things", new InviteMember({ accountId, bucketId, email: bensEmail }), new NotOneThing()],
  [
    "someone without a real email address",
    new InviteMember({ accountId, email: "Ben" }),
    new InvalidEmail({ email: "Ben" }),
  ],
  ["the user", new InviteMember({ accountId, email: "ANA@example.com" }), new OwnEmail()],
  [
    "a member",
    new InviteMember({ accountId, email: bensEmail }),
    new AlreadyMember({ email: bensEmail }),
  ],
] as const) {
  it.effect(`an invitation for ${what} is refused`, () =>
    story(...givenSharedSavings, ...anaAsks, Story.when(command), Story.rejected(refusal)),
  );
}

it.effect("someone who is invited already can't be invited again", () =>
  story(
    ...givenInvitation,
    ...anaAsks,
    Story.when(new InviteMember({ accountId, email: bensEmail })),
    Story.rejected(new AlreadyInvited({ email: bensEmail })),
  ),
);

it.effect("only the owner invites: a member is refused, and others don't find the account", () =>
  story(
    ...givenSharedSavings,
    ...given(bensAccount, new AccountOpened({ ...opened, ownerId: ben, name: "Ben's" })),
    ...benAsks,
    Story.when(new InviteMember({ accountId, email: calsEmail })),
    Story.rejected(new NotOwner()),
    ...anaAsks,
    Story.when(new InviteMember({ accountId: bensAccount.id, email: calsEmail })),
    Story.rejected(new AccountNotFound({ account: bensAccount.id, similar: [] })),
  ),
);

it.effect("a member records money like the owner, but can't rename or close", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...givenSharedSavings,
    ...benAsks,
    Story.when(new RecordMoneyIn({ accountId, amount: 1_000, date: "2026-01-15" })),
    Story.then(
      savings,
      new MoneyInRecorded({ amount: 1_000, balanceAfter: 151_050, date: "2026-01-15", ...byBen }),
    ),
    Story.when(
      new RenameAccount({ accountId, ownerId: ana, currentName: "BPI Savings", name: "Ours" }),
    ),
    Story.rejected(new NotOwner()),
    Story.when(
      new RenameAccount({ accountId, ownerId: ben, currentName: "BPI Savings", name: "Ours" }),
    ),
    Story.rejected(new NotOwner()),
    Story.when(new CloseAccount({ accountId, ownerId: ben, currentName: "BPI Savings" })),
    Story.rejected(new NotOwner()),
  ),
);

it.effect("a shared account counts in full in everyone's totals", () =>
  story(
    ...givenSharedSavings,
    ...benAsks,
    Story.query(Overview, {}, ({ totals, accounts }) => {
      expect(totals).toEqual([
        { currency: "PHP", decimals: 2, balance: 150_050, unallocated: 150_050 },
      ]);
      expect(accounts).toEqual([sharedSavings]);
    }),
  ),
);

it.effect("a closed account can't be shared, takes no answer, and can still be read", () =>
  story(
    ...given(savings, new AccountOpened({ ...opened, openingBalance: 0 })),
    Story.given(
      savings,
      ...joined({ accountId }),
      new MemberInvited({ accountId, email: calsEmail, ...byAna }),
      new AccountClosed(byAna),
    ),
    ...anaAsks,
    Story.when(new InviteMember({ accountId, email: "dan@example.com" })),
    Story.rejected(new AccountIsClosed({ accountId })),
    ...benAsks,
    Story.query(AccountDetails, { account: accountId }, { closed: true }),
  ),
);

it.effect("two things with the same name are told apart by their owner", () =>
  story(
    ...givenSharedSavings,
    ...given(bensAccount, new AccountOpened({ ...opened, ownerId: ben, userId: ben })),
    ...benAsks,
    Story.query(AccountDetails, { account: "bpi savings" }),
    Story.rejected(
      new SeveralAccountsMatch({
        account: "bpi savings",
        matches: [
          { accountId: bensAccount.id, name: "BPI Savings" },
          { accountId, name: "BPI Savings", owner: anaIs },
        ],
      }),
    ),
  ),
);

it.effect("what is shared is no longer listed as an invitation, also after both kinds", () =>
  story(
    ...givenSharedSavings,
    ...givenSharedTithes,
    ...benAsks,
    Story.query(InvitationList, {}, []),
  ),
);
