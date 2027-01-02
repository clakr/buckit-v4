import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkMoney } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EarmarkMoved, MoveEarmark } from "../src/Account/MoveEarmark.command.ts";
import { NotMakerOrOwner } from "../src/Account/NotMakerOrOwner.rejection.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { EarmarkExceeded, ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import {
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "../src/Account/TransferMoney.command.ts";
import { ActivityLog } from "../src/Activity/ActivityLog.query.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "../src/Bucket/BucketUsedInAccount.event.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  ben,
  cal,
  created,
  createdGoal,
  given,
  givenBucket,
  givenGoal,
  goalUsedIn,
  handlers,
  house,
  opened,
  savings,
  tithes,
  trip,
  usedIn,
} from "./fixtures.ts";
import {
  anaAsks,
  anaIs,
  benAsks,
  benAsksWithoutPurpose,
  benIs,
  bensAccount,
  bensBucket,
  calsEmail,
  givenBothSetAside,
  givenSharedSavings,
  givenSharedTithes,
  joined,
} from "./sharing.ts";

const story = Story.make(Buckit, { layer: handlers });
const accountId = savings.id;
const bucketId = tithes.id;
const date = "2026-01-15";
const byAna = { userId: ana, agentId: agent, date };
const byBen = { userId: ben, agentId: agent, date };
const inSavings = (place: number) => EntryId.make(`${accountId}:${place}`);
const today = Story.clock("2026-01-20T08:00:00Z");
const php = { currency: opened.currency, decimals: 2 };
const given90k = [
  today,
  ...givenSharedSavings,
  ...givenSharedTithes,
  ...givenBothSetAside,
] as const;

it.effect("everyone on a shared account sees how much each of them set aside", () =>
  story(
    ...given90k,
    ...benAsks,
    Story.query(AccountDetails, { account: accountId }, ({ unallocated, earmarks }) => {
      expect(unallocated).toBe(60_050);
      expect(earmarks).toEqual([
        {
          bucketId,
          name: "Tithes",
          amount: 90_000,
          setAsideBy: [
            { userId: ana, amount: 60_000 },
            { userId: ben, amount: 30_000 },
          ],
        },
      ]);
    }),
  ),
);

const spentByBen = new MoneyOutRecorded({
  ...byBen,
  amount: 50_000,
  balanceAfter: 100_050,
  earmark: {
    bucketId,
    change: -50_000,
    parts: [
      { userId: ben, change: -30_000 },
      { userId: ana, change: -20_000 },
    ],
    heldAfter: 40_000,
    earmarkedAfter: 40_000,
  },
});

it.effect("spending from a shared bucket takes the user's own part first, then the others'", () =>
  story(
    ...given90k,
    ...benAsks,
    Story.when(new RecordMoneyOut({ accountId, bucketId, amount: 50_000, date })),
    Story.replied({ fromBucket: 50_000, fromUnallocated: 0 }),
    Story.then(savings, spentByBen),
    Story.query(AccountDetails, { account: accountId }, ({ earmarks }) => {
      expect(earmarks[0]?.setAsideBy).toEqual([{ userId: ana, amount: 40_000 }]);
    }),
  ),
);

it.effect("someone who isn't on the bucket any more spends only what they set aside", () =>
  story(
    ...given90k,
    ...benAsksWithoutPurpose,
    Story.when(new RecordMoneyOut({ accountId, bucketId, amount: 50_000, date })),
    Story.replied({ fromBucket: 30_000, fromUnallocated: 20_000 }),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...byBen,
        amount: 50_000,
        balanceAfter: 100_050,
        earmark: { bucketId, change: -30_000, heldAfter: 60_000, earmarkedAfter: 60_000 },
      }),
    ),
  ),
);

it.effect("reversing it gives each person's part back", () =>
  story(
    ...given90k,
    Story.given(savings, spentByBen),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(6) })),
    Story.replied({ notTakenBack: 0 }),
    Story.then(
      savings,
      new EntryReversed({
        ...byAna,
        reverses: inSavings(6),
        change: 50_000,
        balanceAfter: 150_050,
        earmark: {
          bucketId,
          change: 50_000,
          parts: [
            { userId: ben, change: 30_000 },
            { userId: ana, change: 20_000 },
          ],
          notTakenBack: 0,
          heldAfter: 90_000,
          earmarkedAfter: 90_000,
        },
      }),
    ),
    Story.query(AccountDetails, { account: accountId }, ({ earmarks }) => {
      expect(earmarks[0]?.setAsideBy).toEqual([
        { userId: ana, amount: 60_000 },
        { userId: ben, amount: 30_000 },
      ]);
    }),
  ),
);

it.effect("reversing an earmark takes back only what its maker still has there", () =>
  story(
    ...given90k,
    Story.given(savings, spentByBen),
    ...benAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(5) })),
    Story.replied({ notTakenBack: 30_000 }),
    Story.then(
      savings,
      new EntryReversed({
        ...byBen,
        reverses: inSavings(5),
        change: 0,
        balanceAfter: 100_050,
        earmark: {
          bucketId,
          change: 0,
          notTakenBack: 30_000,
          heldAfter: 40_000,
          earmarkedAfter: 40_000,
        },
      }),
    ),
  ),
);

it.effect("an entry is reversed only by who made it or by the account's owner", () =>
  story(
    today,
    ...givenSharedSavings,
    Story.given(
      savings,
      new MoneyInRecorded({ ...byAna, amount: 1_000, balanceAfter: 151_050 }),
      new MoneyInRecorded({ ...byBen, amount: 1_000, balanceAfter: 152_050 }),
    ),
    ...benAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(4) })),
    Story.rejected(new NotMakerOrOwner({ entryId: inSavings(4) })),
    Story.when(new ReverseEntry({ entryId: inSavings(1) })),
    Story.rejected(new NotMakerOrOwner({ entryId: inSavings(1) })),
    Story.when(new ReverseEntry({ entryId: inSavings(5) })),
    Story.then(
      savings,
      new EntryReversed({
        ...byBen,
        reverses: inSavings(5),
        change: -1_000,
        balanceAfter: 151_050,
      }),
    ),
  ),
);

it.effect("a release takes the user's own part, and no more than that", () =>
  story(
    ...given90k,
    ...benAsks,
    Story.when(new ReleaseEarmark({ accountId, bucketId, amount: 30_001, date })),
    Story.rejected(new EarmarkExceeded({ bucketId, held: 30_000, amount: 30_001 })),
    Story.when(new ReleaseEarmark({ accountId, bucketId, amount: 30_000, date })),
    Story.then(
      savings,
      new EarmarkReleased({
        ...byBen,
        bucketId,
        amount: 30_000,
        heldAfter: 60_000,
        earmarkedAfter: 60_000,
      }),
    ),
  ),
);

it.effect("only the account's owner releases what someone else set aside", () =>
  story(
    ...given90k,
    ...benAsks,
    Story.when(new ReleaseEarmark({ accountId, bucketId, setAsideBy: ana, amount: 10_000, date })),
    Story.rejected(new NotOwner()),
    ...anaAsks,
    Story.when(new ReleaseEarmark({ accountId, bucketId, setAsideBy: ben, amount: 10_000, date })),
    Story.then(
      savings,
      new EarmarkReleased({
        ...byAna,
        bucketId,
        amount: 10_000,
        parts: [{ userId: ben, change: -10_000 }],
        heldAfter: 80_000,
        earmarkedAfter: 80_000,
      }),
    ),
    Story.query(AccountDetails, { account: accountId }, ({ earmarks }) => {
      expect(earmarks[0]?.setAsideBy).toEqual([
        { userId: ana, amount: 60_000 },
        { userId: ben, amount: 20_000 },
      ]);
    }),
  ),
);

it.effect("what the owner moves of someone else's becomes the owner's own", () =>
  story(
    ...given90k,
    ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
    ...anaAsks,
    Story.when(
      new MoveEarmark({
        accountId,
        fromBucketId: bucketId,
        toBucketId: trip.id,
        setAsideBy: ben,
        amount: 30_000,
        date,
      }),
    ),
    Story.then(
      savings,
      new EarmarkMoved({
        ...byAna,
        amount: 30_000,
        from: { bucketId, heldAfter: 60_000, parts: [{ userId: ben, change: -30_000 }] },
        to: { bucketId: trip.id, heldAfter: 30_000 },
      }),
    ),
    Story.then(trip, usedIn(savings)),
    Story.query(AccountDetails, { account: accountId }, ({ earmarks }) => {
      expect(earmarks.map(({ setAsideBy }) => setAsideBy)).toEqual([
        [{ userId: ana, amount: 60_000 }],
        [{ userId: ana, amount: 30_000 }],
      ]);
    }),
  ),
);

const bensEarmark = new MoneyEarmarked({
  ...byBen,
  bucketId: bensBucket.id,
  amount: 20_000,
  heldAfter: 20_000,
  earmarkedAfter: 20_000,
});
const givenBensBucket = givenBucket(
  bensBucket,
  new BucketCreated({ ...created, ownerId: ben, userId: ben, name: "Secret gift" }),
);

it.effect(
  "a member sets money aside for a bucket of their own, which the others see as private",
  () =>
    story(
      today,
      ...givenSharedSavings,
      ...givenBensBucket,
      ...benAsks,
      Story.when(new EarmarkMoney({ accountId, bucketId: bensBucket.id, amount: 20_000, date })),
      Story.then(savings, bensEarmark),
      Story.then(bensBucket, usedIn(savings)),
      ...anaAsks,
      Story.query(AccountDetails, { account: accountId }, ({ earmarks }) => {
        expect(earmarks).toEqual([
          {
            bucketId: bensBucket.id,
            private: true,
            amount: 20_000,
            setAsideBy: [{ userId: ben, amount: 20_000 }],
          },
        ]);
      }),
      Story.query(ActivityLog, {}, ({ entries: [newest] }) => {
        expect(newest?.kind).toBe("earmark");
        expect(newest?.earmark).toEqual({ bucketId: bensBucket.id, private: true, change: 20_000 });
        expect(newest?.madeBy).toEqual(benIs);
        expect(JSON.stringify(newest)).not.toContain("Secret gift");
      }),
      Story.when(new EarmarkMoney({ accountId, bucketId: bensBucket.id, amount: 1_000, date })),
      Story.rejected(new BucketNotFound({ bucket: bensBucket.id, similar: [] })),
    ),
);

/** Ben also set 100.00 aside for the shared tithes, in an account that only he is on. */
const givenInBensAccount = [
  ...given(
    bensAccount,
    new AccountOpened({ ...opened, ownerId: ben, userId: ben, name: "Hidden" }),
  ),
  Story.given(
    bensAccount,
    new MoneyEarmarked({
      ...byBen,
      bucketId,
      amount: 10_000,
      heldAfter: 10_000,
      earmarkedAfter: 10_000,
    }),
  ),
  Story.given(tithes, new BucketUsedInAccount({ accountId: bensAccount.id })),
] as const;

it.effect("a shared bucket shows what each person set aside, but not other people's accounts", () =>
  story(
    ...given90k,
    ...givenInBensAccount,
    ...anaAsks,
    Story.query(BucketDetails, { bucket: "tithes" }, (bucket) => {
      expect(bucket.totals).toEqual([{ ...php, amount: 100_000 }]);
      expect(bucket.people).toEqual([
        { ...anaIs, role: "owner", setAside: [{ ...php, amount: 60_000 }] },
        { ...benIs, role: "member", setAside: [{ ...php, amount: 40_000 }] },
      ]);
      expect(bucket.earmarks).toEqual([
        { accountId, accountName: "BPI Savings", ...php, amount: 90_000 },
      ]);
      expect(JSON.stringify(bucket)).not.toContain("Hidden");
      expect(JSON.stringify(bucket)).not.toContain(bensAccount.id);
    }),
  ),
);

it.effect("a shared goal's progress counts what everyone set aside, wherever it is", () =>
  story(
    today,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.given(house, ...joined({ goalId: house.id })),
    ...given(bensAccount, new AccountOpened({ ...opened, ownerId: ben, name: "Hidden" })),
    Story.given(
      bensAccount,
      new MoneyEarmarked({
        ...byBen,
        goalId: house.id,
        amount: 50_000,
        heldAfter: 50_000,
        earmarkedAfter: 50_000,
      }),
    ),
    Story.given(house, goalUsedIn(bensAccount)),
    ...anaAsks,
    Story.query(GoalDetails, { goal: "House" }, (goal) => {
      expect(goal.progress).toEqual({ saved: 50_000, percent: 25, leftOut: [] });
      expect(goal.earmarks).toEqual([]);
      expect(goal.people?.map(({ setAside }) => setAside)).toEqual([
        [],
        [{ ...php, amount: 50_000 }],
      ]);
    }),
  ),
);

it.effect("a third person's part is taken after the user's own, in turn", () =>
  story(
    ...given90k,
    Story.given(savings, ...joined({ accountId }, cal, calsEmail)),
    Story.given(
      savings,
      new MoneyEarmarked({
        ...byBen,
        userId: cal,
        bucketId,
        amount: 5_000,
        heldAfter: 95_000,
        earmarkedAfter: 95_000,
      }),
    ),
    ...anaAsks,
    Story.when(new RecordMoneyOut({ accountId, bucketId, amount: 92_000, date })),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...byAna,
        amount: 92_000,
        balanceAfter: 58_050,
        earmark: {
          bucketId,
          change: -92_000,
          parts: [
            { userId: ana, change: -60_000 },
            { userId: ben, change: -30_000 },
            { userId: cal, change: -2_000 },
          ],
          heldAfter: 3_000,
          earmarkedAfter: 3_000,
        },
      }),
    ),
  ),
);

it.effect("a member transfers only what they set aside, and the account's owner all of it", () =>
  story(
    ...given90k,
    ...givenInBensAccount,
    Story.given(bensAccount, ...joined({ accountId: bensAccount.id }, ana, anaIs.email)),
    ...benAsks,
    Story.when(
      new TransferMoney({
        fromAccountId: accountId,
        toAccountId: bensAccount.id,
        bucketId,
        amount: 30_001,
        date,
      }),
    ),
    Story.rejected(new EarmarkExceeded({ bucketId, held: 30_000, amount: 30_001 })),
    ...anaAsks,
    Story.when(
      new TransferMoney({
        fromAccountId: accountId,
        toAccountId: bensAccount.id,
        bucketId,
        amount: 70_000,
        date,
      }),
    ),
    Story.then(
      savings,
      new TransferSent({
        ...byAna,
        amount: 70_000,
        balanceAfter: 80_050,
        otherSide: {
          accountId: bensAccount.id,
          entryId: EntryId.make(`${bensAccount.id}:5`),
          amount: 70_000,
        },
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
    ),
    Story.then(
      bensAccount,
      new TransferReceived({
        ...byAna,
        amount: 70_000,
        balanceAfter: 220_050,
        otherSide: { accountId, entryId: inSavings(6), amount: 70_000 },
        earmark: { bucketId, change: 70_000, heldAfter: 80_000, earmarkedAfter: 80_000 },
      }),
    ),
  ),
);
