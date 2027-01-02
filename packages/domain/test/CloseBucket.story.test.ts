import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { EarmarkMoney, MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { EarmarkMoved, MoveEarmark } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { ReverseTransfer } from "../src/Account/ReverseTransfer.command.ts";
import {
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "../src/Account/TransferMoney.command.ts";
import { BucketClosedInAccount } from "../src/Bucket/BucketClosedInAccount.event.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketIsClosed } from "../src/Bucket/BucketIsClosed.rejection.ts";
import { BucketList } from "../src/Bucket/BucketList.query.ts";
import { BucketNameClaimed } from "../src/Bucket/BucketNameClaimed.event.ts";
import { BucketNameFreed } from "../src/Bucket/BucketNameFreed.event.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import {
  BucketClosed,
  BucketStillHolds,
  BucketAccountsDiffer,
  CloseBucket,
} from "../src/Bucket/CloseBucket.command.ts";
import {
  BucketAlreadyExists,
  BucketCreated,
  CreateBucket,
} from "../src/Bucket/CreateBucket.command.ts";
import { RenameBucket } from "../src/Bucket/RenameBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { DatePassed } from "../src/DatePassed.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  bucketNameOf,
  cash,
  created,
  forTrip,
  given,
  givenBucket,
  givenTithesInSavings,
  handlers,
  opened,
  openedDollars,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
  trip,
  usedIn,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const entry = { date: "2026-01-15", ...by };
const today = "2026-01-20";
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);
const request = {
  bucketId: tithes.id,
  ownerId: ana,
  currentName: "Tithes",
  accountIds: [savings.id],
  date: today,
};
const { date: _, ...undated } = request;
const closed = new BucketClosed({ ownerId: ana, ...by });
const freed = new BucketNameFreed({ bucketId: tithes.id });
const closedHere = new BucketClosedInAccount({ bucketId: tithes.id });
const released = (amount: number) =>
  new EarmarkReleased({
    ...by,
    bucketId: tithes.id,
    amount,
    heldAfter: 0,
    earmarkedAfter: 0,
    date: today,
  });
const anaAsks = [as(ana), throughAgent, noTimeZone, onPurpose] as const;

/** Of the PHP 1,500.50 in savings, 1,400.00 is for tithes. */
const givenTithes = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...givenTithesInSavings,
] as const;
/** The same after tithes closed. */
const givenClosed = [
  ...givenTithes,
  Story.given(savings, released(140_000), closedHere),
  Story.given(tithes, closed),
  Story.given(bucketNameOf(ana, "Tithes"), freed),
] as const;

it.effect("closing a bucket releases what it holds in every account, all at once", () =>
  story(
    ...givenTithes,
    ...given(cash, new AccountOpened(openedDollars)),
    Story.given(
      cash,
      new MoneyEarmarked({
        ...entry,
        bucketId: tithes.id,
        amount: 2_000,
        heldAfter: 2_000,
        earmarkedAfter: 2_000,
      }),
    ),
    Story.given(tithes, usedIn(cash)),
    ...anaAsks,
    Story.when(new CloseBucket({ ...request, accountIds: [cash.id, savings.id] })),
    Story.then(savings, released(140_000), closedHere),
    Story.then(cash, released(2_000), closedHere),
    Story.then(tithes, closed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
    Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
    Story.query(AccountDetails, { account: cash.id }, { unallocated: 10_000, earmarks: [] }),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "release",
        amount: 140_000,
        earmark: { bucketId: tithes.id, change: -140_000 },
        date: today,
      });
    }),
  ),
);

it.effect("closing a bucket leaves other buckets' earmarks alone", () =>
  story(
    ...givenTithes,
    ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
    Story.given(
      savings,
      new EarmarkMoved({
        ...entry,
        amount: 40_000,
        from: { bucketId: tithes.id, heldAfter: 100_000 },
        to: { bucketId: trip.id, heldAfter: 40_000 },
      }),
    ),
    ...anaAsks,
    Story.when(new CloseBucket(request)),
    Story.then(
      savings,
      new EarmarkReleased({ ...released(100_000), earmarkedAfter: 40_000 }),
      closedHere,
    ),
    Story.then(tithes, closed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
    Story.query(AccountDetails, { account: savings.id }, { earmarks: [forTrip(40_000)] }),
  ),
);

it.effect("a closed bucket leaves the list and can still be read", () => {
  const shown = {
    bucketId: tithes.id,
    ownerId: ana,
    name: "Tithes",
    closed: true,
    totals: [],
    earmarks: [],
  };
  return story(
    ...givenClosed,
    as(ana),
    Story.query(BucketList, {}, []),
    Story.query(BucketList, { includeClosed: true }, [shown]),
    Story.query(BucketDetails, { bucket: tithes.id }, shown),
    Story.query(BucketDetails, { bucket: "tithes" }, shown),
  );
});

it.effect("a bucket that holds nothing closes without a date", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    ...anaAsks,
    Story.when(new CloseBucket({ ...undated, accountIds: [] })),
    Story.replied({ command: "CloseBucket", input: {} }),
    Story.then(tithes, closed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
  ),
);

it.effect("a bucket that still holds money needs today's date to close", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new CloseBucket(undated)),
    Story.rejected(new BucketStillHolds({ accountIds: [savings.id] })),
    Story.when(new CloseBucket({ ...request, date: "2026-02-30" })),
    Story.rejected(new InvalidDate({ date: "2026-02-30" })),
    Story.when(new CloseBucket({ ...request, date: "2026-01-21" })),
    Story.rejected(new DateInFuture({ date: "2026-01-21", latest: today })),
    Story.when(new CloseBucket({ ...request, date: "2026-01-18" })),
    Story.rejected(new DatePassed({ date: "2026-01-18", earliest: "2026-01-19" })),
    Story.then(savings),
    Story.then(tithes),
  ),
);

it.effect(
  "a bucket can't be released before the opening date of an account that holds money for it",
  () =>
    story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...given(savings, new AccountOpened({ ...opened, date: today })),
      ...givenTithesInSavings,
      ...anaAsks,
      Story.when(new CloseBucket({ ...request, date: "2026-01-19" })),
      Story.rejected(new DateBeforeOpening({ date: "2026-01-19", opened: today })),
      Story.then(savings),
    ),
);

it.effect(
  "closing a bucket needs exactly the accounts it was ever used in, and the refusal lists them",
  () =>
    story(
      ...givenTithes,
      ...given(cash, new AccountOpened(openedDollars)),
      ...anaAsks,
      ...[[], [cash.id], [savings.id, cash.id], [savings.id, savings.id]].flatMap((accountIds) => [
        Story.when(new CloseBucket({ ...request, accountIds })),
        Story.rejected(new BucketAccountsDiffer({ accountIds: [savings.id] })),
      ]),
      Story.then(savings),
      Story.then(tithes),
    ),
);

it.effect("money that a transfer brought to another account for a bucket is released too", () =>
  story(
    ...givenTithes,
    ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 0 })),
    ...anaAsks,
    Story.when(
      new TransferMoney({
        fromAccountId: savings.id,
        toAccountId: cash.id,
        bucketId: tithes.id,
        amount: 140_000,
        date: "2026-01-15",
      }),
    ),
    Story.then(
      savings,
      new TransferSent({
        ...entry,
        amount: 140_000,
        balanceAfter: 10_050,
        otherSide: { entryId: inCash(2), accountId: cash.id, amount: 140_000 },
        earmark: { bucketId: tithes.id, change: -140_000, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...entry,
        amount: 140_000,
        balanceAfter: 140_000,
        otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 140_000 },
        earmark: {
          bucketId: tithes.id,
          change: 140_000,
          heldAfter: 140_000,
          earmarkedAfter: 140_000,
        },
      }),
    ),
    Story.then(tithes, usedIn(cash)),
    Story.when(new CloseBucket(request)),
    Story.rejected(new BucketAccountsDiffer({ accountIds: [savings.id, cash.id] })),
    Story.when(new CloseBucket({ ...request, accountIds: [savings.id, cash.id] })),
    Story.then(savings, closedHere),
    Story.then(cash, released(140_000), closedHere),
    Story.then(tithes, closed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
  ),
);

it.effect(
  "a bucket used in an account that has closed since can close, and that account stays as it is",
  () =>
    story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...given(savings, new AccountOpened({ ...opened, openingBalance: 0 })),
      Story.given(savings, new AccountClosed(by)),
      ...givenBucket(tithes, new BucketCreated(created)),
      Story.given(tithes, usedIn(savings)),
      ...anaAsks,
      Story.when(new CloseBucket(undated)),
      Story.then(savings),
      Story.then(tithes, closed),
      Story.then(bucketNameOf(ana, "Tithes"), freed),
    ),
);

it.effect("a closed bucket's name can be used again, and its ID can't", () =>
  story(
    ...givenClosed,
    ...anaAsks,
    Story.when(new CreateBucket({ bucketId: tithes.id, ownerId: ana, name: "Other" })),
    Story.rejected(new BucketAlreadyExists({ bucketId: tithes.id })),
    Story.when(new CreateBucket({ bucketId: trip.id, ownerId: ana, name: "Tithes" })),
    Story.then(trip, new BucketCreated(created)),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameClaimed({ bucketId: trip.id })),
    Story.query(BucketDetails, { bucket: "Tithes" }, { bucketId: trip.id, closed: false }),
  ),
);

const money = { accountId: savings.id, amount: 1, date: "2026-01-15" };
for (const [what, command] of [
  ["an earmark", new EarmarkMoney({ ...money, bucketId: tithes.id })],
  ["money out", new RecordMoneyOut({ ...money, bucketId: tithes.id })],
  ["a release", new ReleaseEarmark({ ...money, bucketId: tithes.id })],
  [
    "an earmark move from it",
    new MoveEarmark({ ...money, fromBucketId: tithes.id, toBucketId: trip.id }),
  ],
  [
    "an earmark move to it",
    new MoveEarmark({ ...money, fromBucketId: trip.id, toBucketId: tithes.id }),
  ],
  [
    "a transfer",
    new TransferMoney({
      fromAccountId: savings.id,
      toAccountId: cash.id,
      bucketId: tithes.id,
      amount: 1,
      date: "2026-01-15",
    }),
  ],
  [
    "a new name",
    new RenameBucket({ bucketId: tithes.id, ownerId: ana, currentName: "Tithes", name: "Other" }),
  ],
  ["another closing", new CloseBucket(request)],
] as const) {
  it.effect(`a closed bucket takes nothing new: ${what} is refused`, () =>
    story(
      ...givenClosed,
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      ...anaAsks,
      Story.when(command),
      Story.rejected(new BucketIsClosed({ bucketId: tithes.id })),
      Story.then(savings),
      Story.then(cash),
      Story.then(tithes),
    ),
  );
}

it.effect("reversing money out leaves what it took from a bucket closed since unallocated", () =>
  story(
    ...givenTithes,
    Story.given(
      savings,
      new MoneyOutRecorded({
        ...entry,
        amount: 140_000,
        balanceAfter: 10_050,
        earmark: { bucketId: tithes.id, change: -140_000, heldAfter: 0, earmarkedAfter: 0 },
      }),
      closedHere,
    ),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(3) })),
    Story.replied({ notTakenBack: 0 }),
    Story.then(
      savings,
      new EntryReversed({
        ...entry,
        reverses: inSavings(3),
        change: 140_000,
        balanceAfter: 150_050,
        earmark: {
          bucketId: tithes.id,
          change: 0,
          notTakenBack: 0,
          heldAfter: 0,
          earmarkedAfter: 0,
        },
      }),
    ),
    Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
  ),
);

it.effect(
  "money out for a closed bucket that was never used in the account comes from unallocated funds",
  () =>
    story(
      ...givenClosed,
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      ...anaAsks,
      Story.when(new RecordMoneyOut({ ...money, accountId: cash.id, bucketId: tithes.id })),
      Story.replied({ fromBucket: 0, fromUnallocated: 1 }),
      Story.then(cash, new MoneyOutRecorded({ ...entry, amount: 1, balanceAfter: 150_049 })),
    ),
);

it.effect(
  "reversing a reversal that gave money back to a bucket closed since takes nothing from it",
  () => {
    const spent = { bucketId: tithes.id, change: -140_000, heldAfter: 0, earmarkedAfter: 0 };
    return story(
      ...givenTithes,
      Story.given(
        savings,
        new MoneyOutRecorded({ ...entry, amount: 140_000, balanceAfter: 10_050, earmark: spent }),
        new EntryReversed({
          ...entry,
          reverses: inSavings(3),
          change: 140_000,
          balanceAfter: 150_050,
          earmark: {
            bucketId: tithes.id,
            change: 140_000,
            notTakenBack: 0,
            heldAfter: 140_000,
            earmarkedAfter: 140_000,
          },
        }),
        released(140_000),
        closedHere,
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: inSavings(4) })),
      Story.replied({ notTakenBack: 140_000 }),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: inSavings(4),
          change: -140_000,
          balanceAfter: 10_050,
          earmark: { ...spent, change: 0, notTakenBack: 140_000 },
        }),
      ),
      Story.query(AccountDetails, { account: savings.id }, { unallocated: 10_050, earmarks: [] }),
    );
  },
);

it.effect("reversing the release that closing a bucket made leaves the money unallocated", () =>
  story(
    ...givenClosed,
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(3) })),
    Story.then(
      savings,
      new EntryReversed({
        ...entry,
        date: today,
        reverses: inSavings(3),
        change: 0,
        balanceAfter: 150_050,
        earmark: {
          bucketId: tithes.id,
          change: 0,
          notTakenBack: 0,
          heldAfter: 0,
          earmarkedAfter: 0,
        },
      }),
    ),
    Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
  ),
);

it.effect(
  "reversing an earmark move from a bucket closed since takes it from the other and leaves it unallocated",
  () =>
    story(
      ...givenTithes,
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      Story.given(
        savings,
        new EarmarkMoved({
          ...entry,
          amount: 140_000,
          from: { bucketId: tithes.id, heldAfter: 0 },
          to: { bucketId: trip.id, heldAfter: 140_000 },
        }),
        closedHere,
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: inSavings(3) })),
      Story.replied({ notTakenBack: 0 }),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: inSavings(3),
          change: 0,
          balanceAfter: 150_050,
          earmark: {
            bucketId: trip.id,
            change: -140_000,
            notTakenBack: 0,
            heldAfter: 0,
            earmarkedAfter: 0,
          },
          otherEarmark: {
            bucketId: tithes.id,
            change: 0,
            notTakenBack: 0,
            heldAfter: 0,
            earmarkedAfter: 0,
          },
        }),
      ),
      Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
    ),
);

it.effect(
  "reversing a transfer that moved an earmark leaves it unallocated once the bucket is closed",
  () =>
    story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...given(savings, new AccountOpened(opened)),
      ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 0 })),
      ...givenTithesInSavings,
      Story.given(
        savings,
        new TransferSent({
          ...entry,
          amount: 140_000,
          balanceAfter: 10_050,
          otherSide: { entryId: inCash(2), accountId: cash.id, amount: 140_000 },
          earmark: { bucketId: tithes.id, change: -140_000, heldAfter: 0, earmarkedAfter: 0 },
        }),
        closedHere,
      ),
      Story.given(
        cash,
        new TransferReceived({
          ...entry,
          amount: 140_000,
          balanceAfter: 140_000,
          otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 140_000 },
          earmark: {
            bucketId: tithes.id,
            change: 140_000,
            heldAfter: 140_000,
            earmarkedAfter: 140_000,
          },
        }),
        released(140_000),
        closedHere,
      ),
      ...anaAsks,
      Story.when(new ReverseTransfer({ entryId: inSavings(3), otherEntryId: inCash(2) })),
      Story.replied({
        command: "ReverseTransfer",
        input: { entryId: inSavings(3), otherEntryId: inCash(2) },
        notTakenBack: 0,
        otherNotTakenBack: 140_000,
      }),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: inSavings(3),
          change: 140_000,
          balanceAfter: 150_050,
          otherSide: { entryId: inCash(5), accountId: cash.id, amount: -140_000 },
          earmark: {
            bucketId: tithes.id,
            change: 0,
            notTakenBack: 0,
            heldAfter: 0,
            earmarkedAfter: 0,
          },
        }),
      ),
      Story.then(
        cash,
        new EntryReversed({
          ...entry,
          reverses: inCash(2),
          change: -140_000,
          balanceAfter: 0,
          otherSide: { entryId: inSavings(5), accountId: savings.id, amount: 140_000 },
          earmark: {
            bucketId: tithes.id,
            change: 0,
            notTakenBack: 140_000,
            heldAfter: 0,
            earmarkedAfter: 0,
          },
        }),
      ),
      Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
    ),
);

it.effect("closing a bucket by a name it no longer has is refused with its name now", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new CloseBucket({ ...request, currentName: "Giving" })),
    Story.rejected(new NameChanged({ name: "Tithes" })),
    Story.then(savings),
    Story.then(tithes),
  ),
);

it.effect("closing someone else's bucket is refused as if it did not exist", () =>
  story(
    ...givenTithes,
    as(ben),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new CloseBucket({ ...request, ownerId: ben, accountIds: [] })),
    Story.rejected(new BucketNotFound({ bucket: tithes.id, similar: [] })),
    Story.when(new CloseBucket(request)),
    Story.rejected(new NotOwner()),
    Story.then(savings),
    Story.then(tithes),
  ),
);

it.effect("closing a bucket again with the same request ID records nothing new", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new CloseBucket(request), { commandId: "request-1" }),
    Story.replied({ command: "CloseBucket", input: { date: today } }),
    Story.then(savings, released(140_000), closedHere),
    Story.then(tithes, closed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
    // The accounts are looked up again for each try, and a closed bucket still names them.
    Story.when(new CloseBucket({ ...request, accountIds: [] }), { commandId: "request-2" }),
    Story.rejected(new BucketAccountsDiffer({ accountIds: [savings.id] })),
    Story.when(new CloseBucket(request), { commandId: "request-1" }),
    Story.replied({ command: "CloseBucket", input: { date: today } }),
    Story.then(savings),
    Story.then(tithes),
  ),
);
