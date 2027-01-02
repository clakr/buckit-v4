import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import {
  EarmarkMoney,
  MoneyEarmarked,
  UnallocatedFundsExceeded,
} from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { AccountReconciled, ReconcileAccount } from "../src/Account/ReconcileAccount.command.ts";
import {
  BalanceExceeded,
  MoneyOutRecorded,
  RecordMoneyOut,
} from "../src/Account/RecordMoneyOut.command.ts";
import { ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { Bucket } from "../src/Bucket/Bucket.aggregate.ts";
import { BucketId } from "../src/Bucket/Bucket.id.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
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
  refusedAsReused,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
  trip,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const request = { accountId: savings.id, bucketId: tithes.id, amount: 20_000, date: "2026-01-15" };
const bensBucket = Bucket.ref(BucketId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7b03"));
const { bucketId: _, ...withoutBucket } = request;
const id = (place: number) => EntryId.make(`${savings.id}:${place}`);

/** Of 150,050 in savings, 50,000 is for tithes, 30,000 for the trip and 70,050 unallocated. */
const givenEarmarks = [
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
    new MoneyEarmarked({
      ...entry,
      bucketId: trip.id,
      amount: 30_000,
      heldAfter: 30_000,
      earmarkedAfter: 80_000,
    }),
  ),
] as const;
const anaAsks = [as(ana), throughAgent, noTimeZone, onPurpose] as const;

/** 20,000 of what tithes held was spent. */
const spent = new MoneyOutRecorded({
  ...entry,
  amount: 20_000,
  balanceAfter: 130_050,
  earmark: { bucketId: tithes.id, change: -20_000, heldAfter: 30_000, earmarkedAfter: 60_000 },
});

it.effect(
  "money out that names a bucket reduces what that bucket holds, and leaves unallocated funds alone",
  () =>
    story(
      ...givenEarmarks,
      ...anaAsks,
      Story.when(new RecordMoneyOut(request)),
      Story.replied({ fromBucket: 20_000, fromUnallocated: 0 }),
      Story.then(savings, spent),
      Story.query(
        AccountDetails,
        { account: savings.id },
        {
          balance: 130_050,
          unallocated: 70_050,
          overEarmarked: false,
          earmarks: [forTithes(30_000), forTrip(30_000)],
        },
      ),
      Story.query(
        BucketDetails,
        { bucket: "Tithes" },
        { totals: [{ currency: opened.currency, decimals: 2, amount: 30_000 }] },
      ),
    ),
);

it.effect(
  "a bucket that holds less than the amount is used up, and the rest comes from unallocated funds",
  () =>
    story(
      ...givenEarmarks,
      ...anaAsks,
      Story.when(new RecordMoneyOut({ ...request, amount: 60_000 })),
      Story.replied({ fromBucket: 50_000, fromUnallocated: 10_000 }),
      Story.then(
        savings,
        new MoneyOutRecorded({
          ...entry,
          amount: 60_000,
          balanceAfter: 90_050,
          earmark: { bucketId: tithes.id, change: -50_000, heldAfter: 0, earmarkedAfter: 30_000 },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 90_050, unallocated: 60_050, overEarmarked: false, earmarks: [forTrip(30_000)] },
      ),
    ),
);

it.effect(
  "money out for a bucket that holds nothing in that account comes from unallocated funds alone",
  () =>
    story(
      ...givenEarmarks,
      Story.given(
        savings,
        new EarmarkReleased({
          ...entry,
          bucketId: tithes.id,
          amount: 50_000,
          heldAfter: 0,
          earmarkedAfter: 30_000,
        }),
      ),
      ...anaAsks,
      Story.when(new RecordMoneyOut(request)),
      Story.replied({ fromBucket: 0, fromUnallocated: 20_000 }),
      Story.then(
        savings,
        new MoneyOutRecorded({ ...entry, amount: 20_000, balanceAfter: 130_050 }),
      ),
    ),
);

it.effect(
  "a bucket the user doesn't have holds nothing for them, so money out that names one leaves every bucket alone",
  () =>
    story(
      ...givenEarmarks,
      ...givenBucket(bensBucket, new BucketCreated({ ...created, ownerId: ben, userId: ben })),
      ...anaAsks,
      Story.when(new RecordMoneyOut({ ...request, bucketId: bensBucket.id })),
      Story.replied({ fromBucket: 0, fromUnallocated: 20_000 }),
      Story.then(
        savings,
        new MoneyOutRecorded({ ...entry, amount: 20_000, balanceAfter: 130_050 }),
      ),
    ),
);

it.effect(
  "money out that names no bucket comes from unallocated funds and leaves every bucket alone",
  () =>
    story(
      ...givenEarmarks,
      ...anaAsks,
      Story.when(new RecordMoneyOut(withoutBucket)),
      Story.replied({ fromBucket: 0, fromUnallocated: 20_000 }),
      Story.then(
        savings,
        new MoneyOutRecorded({ ...entry, amount: 20_000, balanceAfter: 130_050 }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        {
          balance: 130_050,
          unallocated: 50_050,
          overEarmarked: false,
          earmarks: [forTithes(50_000), forTrip(30_000)],
        },
      ),
    ),
);

it.effect(
  "money out beyond unallocated funds is recorded, and new earmarks are refused until enough is released",
  () =>
    story(
      ...givenEarmarks,
      ...anaAsks,
      Story.when(new RecordMoneyOut({ ...request, amount: 130_000 })),
      Story.replied({ fromBucket: 50_000, fromUnallocated: 80_000 }),
      Story.then(
        savings,
        new MoneyOutRecorded({
          ...entry,
          amount: 130_000,
          balanceAfter: 20_050,
          earmark: { bucketId: tithes.id, change: -50_000, heldAfter: 0, earmarkedAfter: 30_000 },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 20_050, unallocated: -9_950, overEarmarked: true, earmarks: [forTrip(30_000)] },
      ),
      Story.when(new EarmarkMoney({ ...request, amount: 1 })),
      Story.rejected(new UnallocatedFundsExceeded({ unallocated: -9_950, amount: 1 })),
      Story.when(new ReleaseEarmark({ ...request, bucketId: trip.id, amount: 9_950 })),
      Story.then(
        savings,
        new EarmarkReleased({
          ...entry,
          bucketId: trip.id,
          amount: 9_950,
          heldAfter: 20_050,
          earmarkedAfter: 20_050,
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { unallocated: 0, overEarmarked: false },
      ),
    ),
);

it.effect(
  "a bucket can still be spent from while the account is over-earmarked, and the shortfall stays the same",
  () =>
    story(
      ...givenEarmarks,
      Story.given(
        savings,
        new MoneyOutRecorded({ ...entry, amount: 80_050, balanceAfter: 70_000 }),
      ),
      ...anaAsks,
      Story.when(new RecordMoneyOut(request)),
      Story.replied({ fromBucket: 20_000, fromUnallocated: 0 }),
      Story.then(
        savings,
        new MoneyOutRecorded({
          ...entry,
          amount: 20_000,
          balanceAfter: 50_000,
          earmark: {
            bucketId: tithes.id,
            change: -20_000,
            heldAfter: 30_000,
            earmarkedAfter: 60_000,
          },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 50_000, unallocated: -10_000, overEarmarked: true },
      ),
    ),
);

it.effect("a reconciliation can leave an account over-earmarked", () =>
  story(
    ...givenEarmarks,
    ...anaAsks,
    Story.when(
      new ReconcileAccount({ accountId: savings.id, balance: 70_000, date: "2026-01-20" }),
    ),
    Story.then(
      savings,
      new AccountReconciled({
        ...entry,
        date: "2026-01-20",
        difference: -80_050,
        balanceAfter: 70_000,
      }),
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: 70_000, unallocated: -10_000, overEarmarked: true },
    ),
  ),
);

it.effect("money out for a bucket still can't exceed the balance", () =>
  story(
    ...givenEarmarks,
    ...anaAsks,
    Story.when(new RecordMoneyOut({ ...request, amount: 150_051 })),
    Story.rejected(new BalanceExceeded({ balance: 150_050, amount: 150_051 })),
    Story.then(savings),
  ),
);

it.effect("money out is listed with what it took from its bucket", () =>
  story(
    ...givenEarmarks,
    Story.given(savings, spent),
    as(ana),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        entryId: id(4),
        kind: "moneyOut",
        amount: 20_000,
        earmark: { bucketId: tithes.id, change: -20_000 },
      });
    }),
  ),
);

it.effect(
  "reversing money out gives the money back to the account and to the bucket it came from",
  () =>
    story(
      ...givenEarmarks,
      Story.given(savings, spent),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(4) })),
      Story.replied({ notTakenBack: 0 }),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: id(4),
          change: 20_000,
          balanceAfter: 150_050,
          earmark: {
            bucketId: tithes.id,
            change: 20_000,
            notTakenBack: 0,
            heldAfter: 50_000,
            earmarkedAfter: 80_000,
          },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 150_050, unallocated: 70_050, earmarks: [forTithes(50_000), forTrip(30_000)] },
      ),
    ),
);

it.effect(
  "reversing money out that a bucket covered only in part gives the bucket back only that part",
  () =>
    story(
      ...givenEarmarks,
      Story.given(
        savings,
        new MoneyOutRecorded({
          ...entry,
          amount: 60_000,
          balanceAfter: 90_050,
          earmark: { bucketId: tithes.id, change: -50_000, heldAfter: 0, earmarkedAfter: 30_000 },
        }),
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(4) })),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: id(4),
          change: 60_000,
          balanceAfter: 150_050,
          earmark: {
            bucketId: tithes.id,
            change: 50_000,
            notTakenBack: 0,
            heldAfter: 50_000,
            earmarkedAfter: 80_000,
          },
        }),
      ),
    ),
);

it.effect(
  "reversing that reversal takes back only what the bucket still holds, and says what is missing",
  () =>
    story(
      ...givenEarmarks,
      Story.given(
        savings,
        spent,
        new EntryReversed({
          ...entry,
          reverses: id(4),
          change: 20_000,
          balanceAfter: 150_050,
          earmark: {
            bucketId: tithes.id,
            change: 20_000,
            notTakenBack: 0,
            heldAfter: 50_000,
            earmarkedAfter: 80_000,
          },
        }),
        new EarmarkReleased({
          ...entry,
          bucketId: tithes.id,
          amount: 45_000,
          heldAfter: 5_000,
          earmarkedAfter: 35_000,
        }),
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(5) })),
      Story.replied({ notTakenBack: 15_000 }),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: id(5),
          change: -20_000,
          balanceAfter: 130_050,
          earmark: {
            bucketId: tithes.id,
            change: -5_000,
            notTakenBack: 15_000,
            heldAfter: 0,
            earmarkedAfter: 30_000,
          },
        }),
      ),
    ),
);

it.effect(
  "sending the same money out again records nothing new, and its request ID can't name another bucket",
  () =>
    story(
      ...givenEarmarks,
      ...anaAsks,
      Story.when(new RecordMoneyOut(request), { commandId: "request-1" }),
      Story.then(savings, spent),
      Story.when(new RecordMoneyOut(request), { commandId: "request-1" }),
      Story.replied({ fromBucket: 20_000, fromUnallocated: 0 }),
      Story.then(savings),
      ...[{ ...request, bucketId: trip.id }, withoutBucket].flatMap((other) => [
        Story.when(new RecordMoneyOut(other), { commandId: "request-1" }),
        refusedAsReused("request-1"),
      ]),
      Story.then(savings),
    ),
);
