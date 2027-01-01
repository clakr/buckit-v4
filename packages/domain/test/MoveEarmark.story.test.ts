import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { EarmarkMoved, MoveEarmark, SamePurpose } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { EarmarkExceeded } from "../src/Account/ReleaseEarmark.command.ts";
import {
  EntryAlreadyReversed,
  EntryReversed,
  ReverseEntry,
} from "../src/Account/ReverseEntry.command.ts";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { Bucket } from "../src/Bucket/Bucket.aggregate.ts";
import { BucketId } from "../src/Bucket/Bucket.id.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { InexactAmount } from "../src/InexactAmount.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  created,
  forTithes,
  forTrip,
  given,
  givenBucket,
  handlers,
  opened,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
  trip,
  usedIn,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const bensBucket = Bucket.ref(BucketId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7b03"));
const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const id = (place: number) => EntryId.make(`${savings.id}:${place}`);
const request = {
  accountId: savings.id,
  fromBucketId: tithes.id,
  toBucketId: trip.id,
  amount: 20_000,
  date: "2026-01-15",
};
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

/** Of the PHP 1,500.50 in savings, 500.00 is for tithes. */
const givenEarmark = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...givenBucket(tithes, new BucketCreated(created)),
  ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
  ...given(savings, new AccountOpened(opened)),
  Story.given(
    savings,
    new MoneyEarmarked({
      ...entry,
      bucketId: tithes.id,
      amount: 50_000,
      heldAfter: 50_000,
      earmarkedAfter: 50_000,
    }),
  ),
  Story.given(tithes, usedIn(savings)),
] as const;

const moved = new EarmarkMoved({
  ...entry,
  amount: 20_000,
  from: { bucketId: tithes.id, heldAfter: 30_000 },
  to: { bucketId: trip.id, heldAfter: 20_000 },
});
const spent = (amount: number, balanceAfter: number) =>
  new MoneyOutRecorded({ ...entry, amount, balanceAfter });

it.effect("an earmark moves from one bucket to another, and unallocated funds stay the same", () =>
  story(
    ...givenEarmark,
    ...anaAsks,
    Story.when(new MoveEarmark(request)),
    Story.then(savings, moved),
    Story.then(trip, usedIn(savings)),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: 150_050, unallocated: 100_050, earmarks: [forTithes(30_000), forTrip(20_000)] },
    ),
    Story.query(BucketDetails, { bucket: "Trip" }, ({ totals }) => {
      expect(totals).toMatchObject([{ amount: 20_000 }]);
    }),
  ),
);

it.effect(
  "an earmark can move in full but not beyond what the bucket holds there, and the refusal says how much",
  () =>
    story(
      ...givenEarmark,
      Story.given(savings, moved),
      Story.given(trip, usedIn(savings)),
      ...anaAsks,
      Story.when(new MoveEarmark({ ...request, amount: 30_001 })),
      Story.rejected(new EarmarkExceeded({ bucketId: tithes.id, held: 30_000, amount: 30_001 })),
      Story.then(savings),
      Story.when(new MoveEarmark({ ...request, amount: 30_000 })),
      Story.then(
        savings,
        new EarmarkMoved({
          ...entry,
          amount: 30_000,
          from: { bucketId: tithes.id, heldAfter: 0 },
          to: { bucketId: trip.id, heldAfter: 50_000 },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { unallocated: 100_050, earmarks: [forTrip(50_000)] },
      ),
      Story.when(new MoveEarmark({ ...request, amount: 1 })),
      Story.rejected(new EarmarkExceeded({ bucketId: tithes.id, held: 0, amount: 1 })),
    ),
);

it.effect("an earmark can move within an over-earmarked account", () =>
  story(
    ...givenEarmark,
    Story.given(savings, spent(110_050, 40_000)),
    ...anaAsks,
    Story.when(new MoveEarmark(request)),
    Story.then(savings, moved),
    Story.then(trip, usedIn(savings)),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: 40_000, unallocated: -10_000, overEarmarked: true },
    ),
  ),
);

it.effect("moving an earmark to the bucket it is in is refused", () =>
  story(
    ...givenEarmark,
    ...anaAsks,
    Story.when(new MoveEarmark({ ...request, toBucketId: tithes.id })),
    Story.rejected(new SamePurpose()),
    Story.then(savings),
  ),
);

it.effect("moving an earmark to a bucket the user doesn't have is refused", () =>
  story(
    ...givenEarmark,
    ...givenBucket(bensBucket, new BucketCreated({ ...created, ownerId: ben, userId: ben })),
    ...anaAsks,
    ...[bensBucket.id, BucketId.make("nothing")].flatMap((toBucketId) => [
      Story.when(new MoveEarmark({ ...request, toBucketId })),
      Story.rejected(new BucketNotFound({ bucket: toBucketId, similar: [] })),
    ]),
    Story.then(savings),
  ),
);

it.effect("a moved earmark is listed as one entry with what it did to both buckets", () =>
  story(
    ...givenEarmark,
    Story.given(savings, moved),
    as(ana),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest, before] }) => {
      expect(latest).toMatchObject({
        entryId: id(3),
        kind: "earmarkMove",
        amount: 20_000,
        earmark: { bucketId: trip.id, change: 20_000 },
        otherEarmark: { bucketId: tithes.id, change: -20_000 },
      });
      expect(before).toMatchObject({ entryId: id(2), kind: "earmark" });
    }),
  ),
);

const reversal = { ...entry, change: 0, balanceAfter: 150_050 };
const movedBack = new EntryReversed({
  ...reversal,
  reverses: id(3),
  earmark: {
    bucketId: trip.id,
    change: -20_000,
    notTakenBack: 0,
    heldAfter: 0,
    earmarkedAfter: 50_000,
  },
  otherEarmark: {
    bucketId: tithes.id,
    change: 20_000,
    notTakenBack: 0,
    heldAfter: 50_000,
    earmarkedAfter: 50_000,
  },
});

it.effect("reversing a moved earmark moves it back, once", () =>
  story(
    ...givenEarmark,
    Story.given(savings, moved),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: id(3) })),
    Story.replied({ notTakenBack: 0 }),
    Story.then(savings, movedBack),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { unallocated: 100_050, earmarks: [forTithes(50_000)] },
    ),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "reversal",
        amount: 0,
        reverses: id(3),
        earmark: { bucketId: trip.id, change: -20_000 },
        otherEarmark: { bucketId: tithes.id, change: 20_000 },
      });
    }),
    Story.when(new ReverseEntry({ entryId: id(3) })),
    Story.rejected(new EntryAlreadyReversed({ entryId: id(3), reversedBy: id(4) })),
  ),
);

it.effect(
  "reversing a moved earmark takes back only what is left, but the first bucket gets its full amount back",
  () =>
    story(
      ...givenEarmark,
      Story.given(
        savings,
        moved,
        new MoneyOutRecorded({
          ...entry,
          amount: 105_050,
          balanceAfter: 45_000,
          earmark: { bucketId: trip.id, change: -15_000, heldAfter: 5_000, earmarkedAfter: 35_000 },
        }),
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(3) })),
      Story.replied({ notTakenBack: 15_000 }),
      Story.then(
        savings,
        new EntryReversed({
          ...reversal,
          balanceAfter: 45_000,
          reverses: id(3),
          earmark: {
            bucketId: trip.id,
            change: -5_000,
            notTakenBack: 15_000,
            heldAfter: 0,
            earmarkedAfter: 50_000,
          },
          otherEarmark: {
            bucketId: tithes.id,
            change: 20_000,
            notTakenBack: 0,
            heldAfter: 50_000,
            earmarkedAfter: 50_000,
          },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { unallocated: -5_000, overEarmarked: true, earmarks: [forTithes(50_000)] },
      ),
    ),
);

it.effect("reversing the reversal of a moved earmark moves it again", () =>
  story(
    ...givenEarmark,
    Story.given(savings, moved, movedBack),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: id(4) })),
    Story.replied({ notTakenBack: 0 }),
    Story.then(
      savings,
      new EntryReversed({
        ...reversal,
        reverses: id(4),
        earmark: {
          bucketId: trip.id,
          change: 20_000,
          notTakenBack: 0,
          heldAfter: 20_000,
          earmarkedAfter: 50_000,
        },
        otherEarmark: {
          bucketId: tithes.id,
          change: -20_000,
          notTakenBack: 0,
          heldAfter: 30_000,
          earmarkedAfter: 50_000,
        },
      }),
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { unallocated: 100_050, earmarks: [forTithes(30_000), forTrip(20_000)] },
    ),
  ),
);

it.effect("reversing a reversal that took back only part moves only that part again", () =>
  story(
    ...givenEarmark,
    Story.given(
      savings,
      moved,
      new MoneyOutRecorded({
        ...entry,
        amount: 15_000,
        balanceAfter: 135_050,
        earmark: { bucketId: trip.id, change: -15_000, heldAfter: 5_000, earmarkedAfter: 35_000 },
      }),
      new EntryReversed({
        ...movedBack,
        balanceAfter: 135_050,
        earmark: {
          bucketId: trip.id,
          change: -5_000,
          notTakenBack: 15_000,
          heldAfter: 0,
          earmarkedAfter: 50_000,
        },
      }),
    ),
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: id(5) })),
    Story.replied({ notTakenBack: 0 }),
    Story.then(
      savings,
      new EntryReversed({
        ...reversal,
        balanceAfter: 135_050,
        reverses: id(5),
        earmark: {
          bucketId: trip.id,
          change: 5_000,
          notTakenBack: 0,
          heldAfter: 5_000,
          earmarkedAfter: 35_000,
        },
        otherEarmark: {
          bucketId: tithes.id,
          change: -20_000,
          notTakenBack: 0,
          heldAfter: 30_000,
          earmarkedAfter: 35_000,
        },
      }),
    ),
  ),
);

it.effect(
  "an earmark moves back and forth exactly, even when the largest exact amount is earmarked",
  () => {
    const most = Number.MAX_SAFE_INTEGER;
    const change = (bucket: typeof tithes, by: number, heldAfter: number) => ({
      bucketId: bucket.id,
      change: by,
      notTakenBack: 0,
      heldAfter,
      earmarkedAfter: most,
    });
    const exact = { ...reversal, balanceAfter: most };
    return story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...givenBucket(tithes, new BucketCreated(created)),
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      ...given(savings, new AccountOpened({ ...opened, openingBalance: most })),
      Story.given(
        savings,
        new MoneyEarmarked({
          ...entry,
          bucketId: tithes.id,
          amount: most,
          heldAfter: most,
          earmarkedAfter: most,
        }),
        new EarmarkMoved({
          ...entry,
          amount: 4,
          from: { bucketId: tithes.id, heldAfter: most - 4 },
          to: { bucketId: trip.id, heldAfter: 4 },
        }),
        new EntryReversed({
          ...exact,
          reverses: id(3),
          earmark: change(trip, -4, 0),
          otherEarmark: change(tithes, 4, most),
        }),
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(4) })),
      Story.then(
        savings,
        new EntryReversed({
          ...exact,
          reverses: id(4),
          earmark: change(trip, 4, 4),
          otherEarmark: change(tithes, -4, most - 4),
        }),
      ),
    );
  },
);

const inexact = Number.MAX_SAFE_INTEGER + 1;
for (const [what, input, refusal] of [
  ["an amount of zero", { amount: 0 }, new AmountNotPositive({ amount: 0 })],
  ["half a cent", { amount: 0.5 }, new InexactAmount({ amount: 0.5 })],
  ["an inexact amount", { amount: inexact }, new InexactAmount({ amount: inexact })],
  ["a date that doesn't exist", { date: "2026-02-30" }, new InvalidDate({ date: "2026-02-30" })],
  [
    "a date in the future",
    { date: "2026-01-21" },
    new DateInFuture({ date: "2026-01-21", latest: "2026-01-20" }),
  ],
  [
    "a date before the account opened",
    { date: "2025-12-30" },
    new DateBeforeOpening({ date: "2025-12-30", opened: "2025-12-31" }),
  ],
  ["a note of 501 characters", { note: "a".repeat(501) }, new NoteTooLong({ longest: 500 })],
] as const) {
  it.effect(`moving an earmark with ${what} is refused`, () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(new MoveEarmark({ ...request, ...input })),
      Story.rejected(refusal),
      Story.then(savings),
    ),
  );
}

it.effect(
  "moving an earmark in someone else's account is refused as if the account did not exist",
  () =>
    story(
      ...givenEarmark,
      as(ben),
      throughAgent,
      noTimeZone,
      Story.when(new MoveEarmark(request)),
      Story.rejected(new AccountNotFound({ account: savings.id, similar: [] })),
      Story.then(savings),
    ),
);

it.effect(
  "moving an earmark answers with what it recorded, and sending it again records nothing new",
  () => {
    const { accountId, ...input } = request;
    const recorded = { command: "MoveEarmark", input: { ...input, note: "Trip first" } };
    const noted = new MoveEarmark({ ...request, note: "Trip first" });
    return story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(noted, { commandId: "request-1" }),
      Story.replied(recorded),
      Story.then(savings, new EarmarkMoved({ ...moved, note: "Trip first" })),
      Story.then(trip, usedIn(savings)),
      Story.when(noted, { commandId: "request-1" }),
      Story.replied(recorded),
      Story.then(savings),
    );
  },
);
