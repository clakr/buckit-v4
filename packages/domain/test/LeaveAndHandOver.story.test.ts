import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountList } from "../src/Account/AccountList.query.ts";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { AccountNameFreed } from "../src/Account/AccountNameFreed.event.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { HandOverAccount } from "../src/Account/HandOverAccount.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { PurposeLeftInAccount } from "../src/Account/PurposeLeftInAccount.event.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { AccountRenamed, RenameAccount } from "../src/Account/RenameAccount.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { ActivityLog } from "../src/Activity/ActivityLog.query.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketList } from "../src/Bucket/BucketList.query.ts";
import { BucketNameClaimed } from "../src/Bucket/BucketNameClaimed.event.ts";
import { BucketNameFreed } from "../src/Bucket/BucketNameFreed.event.ts";
import { HandOverBucket } from "../src/Bucket/HandOverBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { AchieveGoal, GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalIsAchieved } from "../src/Goal/GoalIsAchieved.rejection.ts";
import { GoalNameClaimed } from "../src/Goal/GoalNameClaimed.event.ts";
import { GoalNameFreed } from "../src/Goal/GoalNameFreed.event.ts";
import { HandOverGoal } from "../src/Goal/HandOverGoal.command.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { InvitationDeclined } from "../src/Sharing/InvitationDeclined.event.ts";
import { MemberInvited } from "../src/Sharing/MemberInvited.event.ts";
import { MemberLeft } from "../src/Sharing/MemberLeft.event.ts";
import { NewOwnerHasName } from "../src/Sharing/NewOwnerHasName.rejection.ts";
import { NotMember } from "../src/Sharing/NotMember.rejection.ts";
import { OwnershipHandedOver } from "../src/Sharing/OwnershipHandedOver.event.ts";
import {
  LeavingAccountsDiffer,
  LeavingReleases,
  OwnerCannotLeave,
  RemoveMember,
} from "../src/Sharing/RemoveMember.command.ts";
import {
  agent,
  ana,
  as,
  ben,
  bucketNameOf,
  cal,
  createdGoal,
  given,
  givenGoal,
  goalNameOf,
  handlers,
  house,
  nameOf,
  opened,
  savings,
  tithes,
  usedIn,
} from "./fixtures.ts";
import {
  anaAsks,
  anaIs,
  benAsks,
  benIs,
  bensAccount,
  bensEmail,
  givenBothSetAside,
  givenSharedSavings,
  givenSharedTithes,
  joined,
} from "./sharing.ts";

const story = Story.make(Buckit, { layer: handlers });
const accountId = savings.id;
const bucketId = tithes.id;
const goalId = house.id;
const date = "2026-01-20";
const byAna = { userId: ana, agentId: agent };
const byBen = { userId: ben, agentId: agent };
const today = Story.clock("2026-01-20T08:00:00Z");
const given90k = [
  today,
  ...givenSharedSavings,
  ...givenSharedTithes,
  ...givenBothSetAside,
] as const;
const inSavings = (place: number) => EntryId.make(`${accountId}:${place}`);

const bensPartReleased = new EarmarkReleased({
  ...byBen,
  date,
  bucketId,
  amount: 30_000,
  heldAfter: 60_000,
  earmarkedAfter: 60_000,
});
const benLeftSavings = new MemberLeft({ ...byBen, accountId, memberId: ben, email: bensEmail });

it.effect("leaving an account releases what the member set aside there, on today's date", () =>
  story(
    ...given90k,
    ...benAsks,
    Story.when(new RemoveMember({ accountId, memberId: ben, accountIds: [] })),
    Story.rejected(new LeavingReleases({ accountIds: [accountId] })),
    Story.when(new RemoveMember({ accountId, memberId: ben, accountIds: [], date })),
    Story.replied({ command: "RemoveMember", input: { accountId, memberId: ben, date } }),
    Story.then(savings, bensPartReleased, benLeftSavings),
    Story.query(AccountList, {}, []),
    Story.query(AccountDetails, { account: accountId }),
    Story.rejected(new AccountNotFound({ account: accountId, similar: [] })),
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries.some(({ account }) => account !== undefined)).toBe(false);
    }),
    ...anaAsks,
    Story.query(AccountDetails, { account: accountId }, (account) => {
      expect(account.people).toBeUndefined();
      expect(account.earmarks).toEqual([{ bucketId, name: "Tithes", amount: 60_000 }]);
    }),
  ),
);

it.effect("the owner removes a member, whose part is released as theirs", () =>
  story(
    ...given90k,
    ...anaAsks,
    Story.when(new RemoveMember({ accountId, memberId: ben, accountIds: [], date })),
    Story.then(
      savings,
      new EarmarkReleased({
        ...byAna,
        date,
        bucketId,
        amount: 30_000,
        parts: [{ userId: ben, change: -30_000 }],
        heldAfter: 60_000,
        earmarkedAfter: 60_000,
      }),
      new MemberLeft({ ...byAna, accountId, memberId: ben, email: bensEmail }),
    ),
  ),
);

it.effect("a member can't remove others, and the owner can't leave", () =>
  story(
    ...givenSharedSavings,
    ...benAsks,
    Story.when(new RemoveMember({ accountId, memberId: cal, accountIds: [] })),
    Story.rejected(new NotOwner()),
    Story.when(new RemoveMember({ accountId, memberId: ana, accountIds: [] })),
    Story.rejected(new OwnerCannotLeave()),
    ...anaAsks,
    Story.when(new RemoveMember({ accountId, memberId: cal, accountIds: [] })),
    Story.rejected(new NotMember({ memberId: cal })),
  ),
);

it.effect("leaving on a date before the account opened is refused", () =>
  story(
    ...given90k,
    Story.given(
      bensAccount,
      new AccountOpened({ ...opened, ownerId: ben, userId: ben, date: "2026-01-21" }),
      new MoneyEarmarked({
        ...byBen,
        date: "2026-01-21",
        bucketId,
        amount: 10_000,
        heldAfter: 10_000,
        earmarkedAfter: 10_000,
      }),
    ),
    Story.given(tithes, usedIn(bensAccount)),
    ...benAsks,
    Story.when(
      new RemoveMember({
        bucketId,
        memberId: ben,
        accountIds: [accountId, bensAccount.id],
        date,
      }),
    ),
    Story.rejected(new DateBeforeOpening({ date, opened: "2026-01-21" })),
  ),
);

const givenInBensAccount = [
  ...given(bensAccount, new AccountOpened({ ...opened, ownerId: ben, userId: ben, name: "Ben's" })),
  Story.given(
    bensAccount,
    new MoneyEarmarked({
      ...byBen,
      date: "2026-01-15",
      bucketId,
      amount: 10_000,
      heldAfter: 10_000,
      earmarkedAfter: 10_000,
    }),
    new MoneyOutRecorded({
      ...byBen,
      date: "2026-01-15",
      amount: 4_000,
      balanceAfter: 146_050,
      earmark: { bucketId, change: -4_000, heldAfter: 6_000, earmarkedAfter: 6_000 },
    }),
  ),
  Story.given(tithes, usedIn(bensAccount)),
] as const;
const benLeaves = new RemoveMember({
  bucketId,
  memberId: ben,
  accountIds: [accountId, bensAccount.id],
  date,
});
const benLeftTithes = new MemberLeft({ ...byBen, bucketId, memberId: ben, email: bensEmail });

it.effect("leaving a bucket releases money only where nobody else on it is on the account", () =>
  story(
    ...given90k,
    ...givenInBensAccount,
    ...benAsks,
    Story.when(new RemoveMember({ bucketId, memberId: ben, accountIds: [] })),
    Story.rejected(new LeavingAccountsDiffer({ accountIds: [accountId, bensAccount.id] })),
    Story.when(benLeaves),
    Story.then(
      bensAccount,
      new EarmarkReleased({
        ...byBen,
        date,
        bucketId,
        amount: 6_000,
        heldAfter: 0,
        earmarkedAfter: 0,
      }),
      new PurposeLeftInAccount({ bucketId }),
    ),
    Story.then(tithes, benLeftTithes),
    Story.query(BucketList, {}, []),
    Story.query(AccountDetails, { account: accountId }, ({ earmarks }) => {
      expect(earmarks[0]?.private).toBe(true);
      expect(earmarks[0]?.amount).toBe(90_000);
    }),
  ),
);

it.effect("after that, a reversal gives nothing back to the bucket there", () =>
  story(
    ...given90k,
    ...givenInBensAccount,
    Story.given(
      bensAccount,
      new EarmarkReleased({
        ...byBen,
        date,
        bucketId,
        amount: 6_000,
        heldAfter: 0,
        earmarkedAfter: 0,
      }),
      new PurposeLeftInAccount({ bucketId }),
    ),
    Story.given(tithes, benLeftTithes),
    ...benAsks,
    Story.when(new ReverseEntry({ entryId: EntryId.make(`${bensAccount.id}:3`) })),
    Story.then(
      bensAccount,
      new EntryReversed({
        ...byBen,
        date: "2026-01-15",
        reverses: EntryId.make(`${bensAccount.id}:3`),
        change: 4_000,
        balanceAfter: 150_050,
        earmark: { bucketId, change: 0, notTakenBack: 0, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
  ),
);

it.effect("what would go back to someone who left the account stays unallocated", () =>
  story(
    ...given90k,
    Story.given(
      savings,
      new MoneyOutRecorded({
        ...byAna,
        date: "2026-01-15",
        amount: 70_000,
        balanceAfter: 80_050,
        earmark: {
          bucketId,
          change: -70_000,
          parts: [
            { userId: ana, change: -60_000 },
            { userId: ben, change: -10_000 },
          ],
          heldAfter: 20_000,
          earmarkedAfter: 20_000,
        },
      }),
      new EarmarkReleased({
        ...byBen,
        date,
        bucketId,
        amount: 20_000,
        heldAfter: 0,
        earmarkedAfter: 0,
      }),
      benLeftSavings,
    ),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(6) })),
    Story.then(
      savings,
      new EntryReversed({
        ...byAna,
        date: "2026-01-15",
        reverses: inSavings(6),
        change: 70_000,
        balanceAfter: 150_050,
        earmark: {
          bucketId,
          change: 60_000,
          notTakenBack: 0,
          heldAfter: 60_000,
          earmarkedAfter: 60_000,
        },
      }),
    ),
  ),
);

it.effect(
  "someone who left a bucket still shows there while their money is in a shared account",
  () =>
    story(
      ...given90k,
      Story.given(tithes, ...joined({ bucketId }, cal, "cal@example.com"), benLeftTithes),
      ...anaAsks,
      Story.query(BucketDetails, { bucket: "tithes" }, ({ people }) => {
        expect(
          people?.map(({ name, role, setAside }) => [name, role, setAside[0]?.amount]),
        ).toEqual([
          ["Ana", "owner", 60_000],
          ["Cal", "member", undefined],
          ["Ben", "left", 30_000],
        ]);
      }),
    ),
);

const handOver = new HandOverAccount({
  accountId,
  ownerId: ana,
  currentName: "BPI Savings",
  newOwnerId: ben,
});
const handedOver = new OwnershipHandedOver({
  ...byAna,
  accountId,
  ownerId: ben,
  formerOwner: { userId: ana, email: anaIs.email },
});

it.effect(
  "handing an account over makes the member its owner at once, and the owner a member",
  () =>
    story(
      ...given90k,
      ...anaAsks,
      Story.when(handOver),
      Story.replied({ command: "HandOverAccount", input: { newOwnerId: ben } }),
      Story.then(savings, handedOver),
      Story.then(nameOf(ana, "BPI Savings"), new AccountNameFreed({ accountId })),
      Story.then(nameOf(ben, "BPI Savings"), new AccountNameClaimed({ accountId })),
      Story.query(AccountList, {}, ([account, ...others]) => {
        expect(others).toEqual([]);
        expect(account?.ownerId).toBe(ben);
        expect(account?.people).toEqual([
          { ...benIs, role: "owner" },
          { ...anaIs, role: "member" },
        ]);
        // Who set what aside stays the same.
        expect(account?.earmarks[0]?.setAsideBy).toEqual([
          { userId: ana, amount: 60_000 },
          { userId: ben, amount: 30_000 },
        ]);
      }),
      Story.when(
        new RenameAccount({ accountId, ownerId: ana, currentName: "BPI Savings", name: "Mine" }),
      ),
      Story.rejected(new NotOwner()),
      ...benAsks,
      Story.query(AccountList, {}, (accounts) => {
        expect(accounts.map((account) => account.accountId)).toEqual([accountId]);
      }),
      Story.when(
        new RenameAccount({ accountId, ownerId: ben, currentName: "BPI Savings", name: "Ours" }),
      ),
      Story.then(savings, new AccountRenamed({ ...byBen, name: "Ours" })),
      Story.then(nameOf(ben, "BPI Savings"), new AccountNameFreed({ accountId })),
      Story.then(nameOf(ben, "Ours"), new AccountNameClaimed({ accountId })),
    ),
);

it.effect(
  "the former owner can then leave, which releases their own part, and sees it no more",
  () =>
    story(
      ...given90k,
      Story.given(savings, handedOver),
      Story.given(nameOf(ana, "BPI Savings"), new AccountNameFreed({ accountId })),
      Story.given(nameOf(ben, "BPI Savings"), new AccountNameClaimed({ accountId })),
      ...anaAsks,
      Story.when(new RemoveMember({ accountId, memberId: ana, accountIds: [], date })),
      Story.then(
        savings,
        new EarmarkReleased({
          ...byAna,
          date,
          bucketId,
          amount: 60_000,
          heldAfter: 30_000,
          earmarkedAfter: 30_000,
        }),
        new MemberLeft({ ...byAna, accountId, memberId: ana, email: anaIs.email }),
      ),
      Story.query(AccountList, {}, []),
    ),
);

it.effect("an account goes only to a member, by its current name, when that name is free", () =>
  story(
    ...givenSharedSavings,
    ...anaAsks,
    Story.when(new HandOverAccount({ ...handOver, newOwnerId: cal })),
    Story.rejected(new NotMember({ memberId: cal })),
    Story.when(new HandOverAccount({ ...handOver, newOwnerId: ana })),
    Story.rejected(new NotMember({ memberId: ana })),
    Story.when(new HandOverAccount({ ...handOver, currentName: "Old name" })),
    Story.rejected(new NameChanged({ name: "BPI Savings" })),
    ...benAsks,
    Story.when(new HandOverAccount({ ...handOver, ownerId: ben, newOwnerId: ben })),
    Story.rejected(new NotOwner()),
  ),
);

it.effect("a new owner who has an account with that name can't get it", () =>
  story(
    ...givenSharedSavings,
    ...given(bensAccount, new AccountOpened({ ...opened, ownerId: ben, userId: ben })),
    ...anaAsks,
    Story.when(handOver),
    Story.rejected(new NewOwnerHasName()),
  ),
);

it.effect("a bucket and a goal are handed over the same way", () =>
  story(
    ...givenSharedTithes,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.given(house, ...joined({ goalId })),
    ...anaAsks,
    Story.when(
      new HandOverBucket({ bucketId, ownerId: ana, currentName: "Tithes", newOwnerId: ben }),
    ),
    Story.then(
      tithes,
      new OwnershipHandedOver({
        ...byAna,
        bucketId,
        ownerId: ben,
        formerOwner: { userId: ana, email: anaIs.email },
      }),
    ),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameFreed({ bucketId })),
    Story.then(bucketNameOf(ben, "Tithes"), new BucketNameClaimed({ bucketId })),
    Story.when(new HandOverGoal({ goalId, ownerId: ana, currentName: "House", newOwnerId: ben })),
    Story.then(
      house,
      new OwnershipHandedOver({
        ...byAna,
        goalId,
        ownerId: ben,
        formerOwner: { userId: ana, email: anaIs.email },
      }),
    ),
    Story.then(goalNameOf(ana, "House"), new GoalNameFreed({ goalId })),
    Story.then(goalNameOf(ben, "House"), new GoalNameClaimed({ goalId })),
    Story.when(new AchieveGoal({ goalId, ownerId: ana, currentName: "House" })),
    Story.rejected(new NotOwner()),
  ),
);

it.effect("an achieved goal can't be handed over", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.given(house, ...joined({ goalId }), new GoalAchieved({ ...byAna, ownerId: ana })),
    ...anaAsks,
    Story.when(new HandOverGoal({ goalId, ownerId: ana, currentName: "House", newOwnerId: ben })),
    Story.rejected(new GoalIsAchieved({ goalId })),
  ),
);

it.effect("the log shows who was invited, joined, got the account and left", () =>
  story(
    ...givenSharedSavings,
    Story.given(
      savings,
      handedOver,
      new MemberLeft({ ...byBen, accountId, memberId: ana, email: anaIs.email }),
    ),
    ...benAsks,
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(
        entries.map(({ kind, person, madeBy }) => [kind, person?.email, madeBy?.name]),
      ).toEqual([
        ["memberLeft", "ana@example.com", undefined],
        ["ownershipHandedOver", "Ben@example.com", "Ana"],
        ["memberJoined", "ben@example.com", undefined],
        ["memberInvited", "ben@example.com", "Ana"],
        ["openingBalance", undefined, "Ana"],
      ]);
    }),
  ),
);

it.effect("the only member who left still shows on the bucket while their money is there", () =>
  story(
    ...given90k,
    Story.given(tithes, benLeftTithes),
    ...anaAsks,
    Story.query(BucketDetails, { bucket: "tithes" }, ({ people }) => {
      expect(people?.map(({ name, role, setAside }) => [name, role, setAside[0]?.amount])).toEqual([
        ["Ana", "owner", 60_000],
        ["Ben", "left", 30_000],
      ]);
    }),
  ),
);

it.effect("a release by someone who was never on the account doesn't say who they are", () =>
  story(
    today,
    ...givenInBensAccount,
    Story.given(
      bensAccount,
      ...joined({ accountId: bensAccount.id }, cal, "cal@example.com"),
      new EarmarkReleased({
        ...byAna,
        date,
        bucketId,
        amount: 6_000,
        heldAfter: 0,
        earmarkedAfter: 0,
      }),
    ),
    as(cal),
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries[0]?.kind).toBe("release");
      expect(entries[0]?.madeBy).toBeUndefined();
      expect(JSON.stringify(entries)).not.toContain("ana@example.com");
    }),
  ),
);

it.effect("a release by someone who left the account still says who they are", () =>
  story(
    ...given90k,
    Story.given(savings, bensPartReleased, benLeftSavings),
    Story.given(tithes, benLeftTithes),
    ...anaAsks,
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries.find(({ kind }) => kind === "release")?.madeBy?.name).toBe("Ben");
    }),
  ),
);

it.effect("only the owner sees who was invited and didn't join", () =>
  story(
    ...givenSharedSavings,
    Story.given(
      savings,
      new MemberInvited({ ...byAna, accountId, email: "cal@example.com" }),
      new InvitationDeclined({
        accountId,
        email: "cal@example.com",
        userId: cal,
        agentId: agent,
      }),
    ),
    ...benAsks,
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries.map(({ kind }) => kind)).toEqual(["memberJoined", "openingBalance"]);
    }),
    ...anaAsks,
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries[0]?.kind).toBe("invitationDeclined");
    }),
  ),
);
