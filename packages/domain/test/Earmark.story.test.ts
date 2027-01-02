import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountList } from "../src/Account/AccountList.query.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "../src/Account/BalanceTooLarge.rejection.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import {
  EarmarkMoney,
  MoneyEarmarked,
  UnallocatedFundsExceeded,
} from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { ReconcileAccount } from "../src/Account/ReconcileAccount.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { EarmarkExceeded, ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { Bucket } from "../src/Bucket/Bucket.aggregate.ts";
import { BucketId } from "../src/Bucket/Bucket.id.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketList } from "../src/Bucket/BucketList.query.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { InexactAmount } from "../src/InexactAmount.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  created,
  forTithes,
  forTrip,
  given,
  givenBucket,
  handlers,
  listed,
  opened,
  refusedAsReused,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
  trip,
  usedIn,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const JPY = Currency.make("JPY");
const yenAccount = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a03"));
const bensBucket = Bucket.ref(BucketId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7b03"));
const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const request = { accountId: savings.id, bucketId: tithes.id, amount: 50_000, date: "2026-01-15" };
const id = (place: number) => EntryId.make(`${savings.id}:${place}`);

const givenBuckets = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...givenBucket(tithes, new BucketCreated(created)),
  ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
] as const;
const givenAll = [...givenBuckets, ...given(savings, new AccountOpened(opened))] as const;
const anaAsks = [as(ana), throughAgent, noTimeZone, onPurpose] as const;

const setAside = {
  ...entry,
  bucketId: tithes.id,
  amount: 50_000,
  heldAfter: 50_000,
  earmarkedAfter: 50_000,
};
const earmarked = new MoneyEarmarked(setAside);
const released = (amount: number, left: number) =>
  new EarmarkReleased({ ...setAside, amount, heldAfter: left, earmarkedAfter: left });
const givenEarmark = [
  ...givenAll,
  Story.given(savings, earmarked),
  Story.given(tithes, usedIn(savings)),
] as const;

it.effect("an earmark sets money aside for a bucket while it stays in the account", () =>
  story(
    ...givenAll,
    ...anaAsks,
    Story.when(new EarmarkMoney(request)),
    Story.then(savings, earmarked),
    Story.then(tithes, usedIn(savings)),
    Story.query(
      AccountDetails,
      { account: savings.id },
      {
        ...listed,
        balance: 150_050,
        unallocated: 100_050,
        earmarks: [forTithes(50_000)],
      },
    ),
    Story.query(AccountList, {}, [
      { ...listed, unallocated: 100_050, earmarks: [forTithes(50_000)] },
    ]),
  ),
);

it.effect("earmarks for the same bucket in one account add up", () =>
  story(
    ...givenEarmark,
    ...anaAsks,
    Story.when(new EarmarkMoney({ ...request, amount: 50 })),
    Story.then(
      savings,
      new MoneyEarmarked({ ...setAside, amount: 50, heldAfter: 50_050, earmarkedAfter: 50_050 }),
    ),
    Story.when(new EarmarkMoney({ ...request, bucketId: trip.id, amount: 1_000 })),
    Story.then(
      savings,
      new MoneyEarmarked({
        ...setAside,
        bucketId: trip.id,
        amount: 1_000,
        heldAfter: 1_000,
        earmarkedAfter: 51_050,
      }),
    ),
    Story.then(tithes),
    Story.then(trip, usedIn(savings)),
    Story.query(
      AccountDetails,
      { account: savings.id },
      {
        unallocated: 99_000,
        earmarks: [forTithes(50_050), forTrip(1_000)],
      },
    ),
  ),
);

it.effect(
  "one bucket holds earmarks from several accounts and currencies, each in real amounts",
  () => {
    const cashOpened = new AccountOpened({ ...opened, name: "Cash", openingBalance: 9_000 });
    const yen = new AccountOpened({
      ...opened,
      name: "Yen",
      currency: JPY,
      decimals: 0,
      openingBalance: 30_000,
    });
    return story(
      ...givenEarmark,
      ...given(cash, cashOpened),
      Story.given(
        cash,
        new MoneyEarmarked({ ...setAside, amount: 700, heldAfter: 700, earmarkedAfter: 700 }),
      ),
      ...given(yenAccount, yen),
      ...anaAsks,
      Story.when(new EarmarkMoney({ ...request, accountId: yenAccount.id, amount: 20_000 })),
      Story.then(
        yenAccount,
        new MoneyEarmarked({
          ...setAside,
          amount: 20_000,
          heldAfter: 20_000,
          earmarkedAfter: 20_000,
        }),
      ),
      Story.then(tithes, usedIn(yenAccount)),
      Story.query(
        BucketDetails,
        { bucket: "tithes" },
        {
          name: "Tithes",
          totals: [
            { currency: JPY, decimals: 0, amount: 20_000 },
            { currency: Currency.make("PHP"), decimals: 2, amount: 50_700 },
          ],
          earmarks: [
            {
              accountId: savings.id,
              accountName: "BPI Savings",
              currency: Currency.make("PHP"),
              decimals: 2,
              amount: 50_000,
            },
            {
              accountId: cash.id,
              accountName: "Cash",
              currency: Currency.make("PHP"),
              decimals: 2,
              amount: 700,
            },
            {
              accountId: yenAccount.id,
              accountName: "Yen",
              currency: JPY,
              decimals: 0,
              amount: 20_000,
            },
          ],
        },
      ),
      Story.query(BucketList, {}, (buckets) => {
        expect(buckets.map(({ name, earmarks }) => [name, earmarks.length])).toEqual([
          ["Tithes", 3],
          ["Trip", 0],
        ]);
      }),
    );
  },
);

it.effect(
  "a bucket never adds up amounts whose currency had other decimals when the account opened",
  () => {
    const whole = new AccountOpened({ ...opened, name: "Cash", decimals: 0, openingBalance: 9 });
    const five = { ...setAside, amount: 5, heldAfter: 5, earmarkedAfter: 5 };
    return story(
      ...givenEarmark,
      ...given(cash, whole),
      Story.given(cash, new MoneyEarmarked(five)),
      as(ana),
      Story.query(
        BucketDetails,
        { bucket: "Tithes" },
        {
          totals: [
            { currency: opened.currency, decimals: 2, amount: 50_000 },
            { currency: opened.currency, decimals: 0, amount: 5 },
          ],
        },
      ),
    );
  },
);

it.effect(
  "an earmark can take all unallocated funds but not more, and the refusal says how much there is",
  () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(new EarmarkMoney({ ...request, amount: 100_051 })),
      Story.rejected(new UnallocatedFundsExceeded({ unallocated: 100_050, amount: 100_051 })),
      Story.then(savings),
      Story.when(new EarmarkMoney({ ...request, amount: 100_050 })),
      Story.then(
        savings,
        new MoneyEarmarked({
          ...setAside,
          amount: 100_050,
          heldAfter: 150_050,
          earmarkedAfter: 150_050,
        }),
      ),
      Story.when(new EarmarkMoney({ ...request, amount: 1 })),
      Story.rejected(new UnallocatedFundsExceeded({ unallocated: 0, amount: 1 })),
    ),
);

it.effect(
  "an over-earmarked account shows it and takes no new earmarks until enough is released",
  () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(
        new RecordMoneyOut({ accountId: savings.id, amount: 100_060, date: "2026-01-15" }),
      ),
      Story.then(
        savings,
        new MoneyOutRecorded({ ...entry, amount: 100_060, balanceAfter: 49_990 }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 49_990, overdrawn: false, unallocated: -10, overEarmarked: true },
      ),
      Story.when(new EarmarkMoney({ ...request, amount: 1 })),
      Story.rejected(new UnallocatedFundsExceeded({ unallocated: -10, amount: 1 })),
      Story.when(new ReleaseEarmark({ ...request, amount: 11 })),
      Story.then(savings, released(11, 49_989)),
      Story.when(new EarmarkMoney({ ...request, amount: 1 })),
      Story.then(
        savings,
        new MoneyEarmarked({ ...setAside, amount: 1, heldAfter: 49_990, earmarkedAfter: 49_990 }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { unallocated: 0, overEarmarked: false },
      ),
    ),
);

it.effect("an overdrawn account without earmarks is not over-earmarked", () =>
  story(
    ...givenAll,
    Story.given(
      savings,
      new MoneyOutRecorded({ ...entry, amount: 100_050, balanceAfter: 50_000 }),
      new EntryReversed({
        ...entry,
        reverses: id(1),
        change: -150_050,
        balanceAfter: -100_050,
      }),
    ),
    as(ana),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: -100_050, overdrawn: true, unallocated: -100_050, overEarmarked: false },
    ),
  ),
);

it.effect(
  "an earmark is released in part and then in full, and an empty one is no longer shown",
  () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(new ReleaseEarmark({ ...request, amount: 20_000 })),
      Story.then(savings, released(20_000, 30_000)),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 150_050, unallocated: 120_050, earmarks: [forTithes(30_000)] },
      ),
      Story.when(new ReleaseEarmark({ ...request, amount: 30_000 })),
      Story.then(savings, released(30_000, 0)),
      Story.query(AccountDetails, { account: savings.id }, listed),
      Story.query(BucketDetails, { bucket: "Tithes" }, { totals: [], earmarks: [] }),
    ),
);

it.effect(
  "a release can't go beyond what the bucket holds in that account, and the refusal says how much",
  () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(new ReleaseEarmark({ ...request, amount: 50_001 })),
      Story.rejected(new EarmarkExceeded({ bucketId: tithes.id, held: 50_000, amount: 50_001 })),
      Story.when(new ReleaseEarmark({ ...request, bucketId: trip.id, amount: 1 })),
      Story.rejected(new EarmarkExceeded({ bucketId: trip.id, held: 0, amount: 1 })),
      Story.then(savings),
    ),
);

it.effect("earmarks and releases are listed as entries with their bucket", () =>
  story(
    ...givenEarmark,
    Story.given(savings, new EarmarkReleased({ ...released(20_000, 30_000), note: "Too much" })),
    as(ana),
    Story.query(EntryList, { account: savings.id }, [
      {
        entryId: id(3),
        kind: "release",
        amount: 20_000,
        earmark: { bucketId: tithes.id, change: -20_000 },
        date: "2026-01-15",
        note: "Too much",
      },
      {
        entryId: id(2),
        kind: "earmark",
        amount: 50_000,
        earmark: { bucketId: tithes.id, change: 50_000 },
      },
      { entryId: id(1), kind: "openingBalance" },
    ]),
  ),
);

it.effect("earmarking for a bucket the user doesn't have is refused", () =>
  story(
    ...givenAll,
    ...givenBucket(bensBucket, new BucketCreated({ ...created, ownerId: ben, userId: ben })),
    ...anaAsks,
    ...[bensBucket.id, BucketId.make("nothing")].flatMap((bucketId) => [
      Story.when(new EarmarkMoney({ ...request, bucketId })),
      Story.rejected(new BucketNotFound({ bucket: bucketId, similar: [] })),
    ]),
    Story.then(savings),
  ),
);

it.effect(
  "a request ID reused for another earmark records nothing, and answers with the first",
  () =>
    story(
      ...givenAll,
      ...anaAsks,
      Story.when(new EarmarkMoney(request), { commandId: "request-1" }),
      Story.then(savings, earmarked),
      Story.then(tithes, usedIn(savings)),
      Story.when(new EarmarkMoney({ ...request, amount: 1, note: "Other" }), {
        commandId: "request-1",
      }),
      Story.replied({
        command: "EarmarkMoney",
        input: { bucketId: tithes.id, amount: 50_000, date: "2026-01-15" },
      }),
      Story.then(savings),
    ),
);

it.effect("a request ID reused for another release on the same account is refused", () =>
  story(
    ...givenEarmark,
    ...anaAsks,
    Story.when(new ReleaseEarmark(request), { commandId: "request-1" }),
    Story.then(savings, released(50_000, 0)),
    Story.when(new ReleaseEarmark({ ...request, amount: 1 }), { commandId: "request-1" }),
    refusedAsReused("request-1"),
  ),
);

const reversal = { ...entry, change: 0, balanceAfter: 150_050 };

it.effect("reversing an earmark takes the money back from the bucket", () =>
  story(
    ...givenEarmark,
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: id(2) })),
    Story.then(
      savings,
      new EntryReversed({
        ...reversal,
        reverses: id(2),
        earmark: {
          bucketId: tithes.id,
          change: -50_000,
          notTakenBack: 0,
          heldAfter: 0,
          earmarkedAfter: 0,
        },
      }),
    ),
    Story.replied({ notTakenBack: 0 }),
    Story.query(AccountDetails, { account: savings.id }, listed),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "reversal",
        amount: 0,
        earmark: { bucketId: tithes.id, change: -50_000 },
        reverses: id(2),
      });
    }),
  ),
);

it.effect(
  "reversing an earmark takes back only what the bucket still holds, and says what is missing",
  () =>
    story(
      ...givenEarmark,
      Story.given(savings, released(20_000, 30_000)),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(2) })),
      Story.replied({ notTakenBack: 20_000 }),
      Story.then(
        savings,
        new EntryReversed({
          ...reversal,
          reverses: id(2),
          earmark: {
            bucketId: tithes.id,
            change: -30_000,
            notTakenBack: 20_000,
            heldAfter: 0,
            earmarkedAfter: 0,
          },
        }),
      ),
      Story.query(AccountDetails, { account: savings.id }, listed),
      Story.when(new ReverseEntry({ entryId: id(4) })),
      Story.replied({ notTakenBack: 0 }),
      Story.then(
        savings,
        new EntryReversed({
          ...reversal,
          reverses: id(4),
          earmark: {
            bucketId: tithes.id,
            change: 30_000,
            notTakenBack: 0,
            heldAfter: 30_000,
            earmarkedAfter: 30_000,
          },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { unallocated: 120_050, earmarks: [forTithes(30_000)] },
      ),
    ),
);

it.effect(
  "reversing a release sets the money aside again, even when that over-earmarks the account",
  () =>
    story(
      ...givenEarmark,
      Story.given(
        savings,
        released(50_000, 0),
        new MoneyOutRecorded({ ...entry, amount: 150_000, balanceAfter: 50 }),
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(3) })),
      Story.then(
        savings,
        new EntryReversed({
          ...reversal,
          balanceAfter: 50,
          reverses: id(3),
          earmark: {
            bucketId: tithes.id,
            change: 50_000,
            notTakenBack: 0,
            heldAfter: 50_000,
            earmarkedAfter: 50_000,
          },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        { balance: 50, unallocated: -49_950, overEarmarked: true, earmarks: [forTithes(50_000)] },
      ),
    ),
);

it.effect(
  "a correction that would leave an inexact amount unallocated or earmarked is refused",
  () => {
    const all = { ...setAside, amount: Number.MAX_SAFE_INTEGER };
    const full = { heldAfter: Number.MAX_SAFE_INTEGER, earmarkedAfter: Number.MAX_SAFE_INTEGER };
    const empty = { heldAfter: 0, earmarkedAfter: 0 };
    return story(
      ...givenBuckets,
      ...given(savings, new AccountOpened({ ...opened, openingBalance: Number.MAX_SAFE_INTEGER })),
      Story.given(
        savings,
        new MoneyEarmarked({ ...all, ...full }),
        new EarmarkReleased({ ...all, ...empty }),
        new MoneyEarmarked({ ...all, ...full }),
      ),
      ...anaAsks,
      Story.when(new ReverseEntry({ entryId: id(3) })),
      Story.rejected(new BalanceTooLarge({ balance: Number.MAX_SAFE_INTEGER, amount: 0 })),
      Story.when(new ReconcileAccount({ accountId: savings.id, balance: -1, date: "2026-01-20" })),
      Story.rejected(new InexactAmount({ amount: -1 - Number.MAX_SAFE_INTEGER })),
      Story.then(savings),
    );
  },
);

for (const [kind, Command, Recorded, after] of [
  ["an earmark", EarmarkMoney, MoneyEarmarked, 100_000],
  ["a release", ReleaseEarmark, EarmarkReleased, 0],
] as const) {
  const recorded = { ...setAside, heldAfter: after, earmarkedAfter: after };

  it.effect(`sending the same request for ${kind} again records nothing new`, () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(new Command(request), { commandId: "request-1" }),
      Story.then(savings, new Recorded(recorded)),
      Story.when(new Command(request), { commandId: "request-1" }),
      Story.then(savings),
    ),
  );

  it.effect(`${kind} needs an exact amount above zero`, () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      ...[0, -1].flatMap((amount) => [
        Story.when(new Command({ ...request, amount })),
        Story.rejected(new AmountNotPositive({ amount })),
      ]),
      ...[0.5, Number.MAX_SAFE_INTEGER + 1].flatMap((amount) => [
        Story.when(new Command({ ...request, amount })),
        Story.rejected(new InexactAmount({ amount })),
      ]),
      Story.then(savings),
    ),
  );

  it.effect(`${kind} follows the same rules for dates and notes as money in and out`, () =>
    story(
      ...givenEarmark,
      ...anaAsks,
      Story.when(new Command({ ...request, date: "2026-02-30" })),
      Story.rejected(new InvalidDate({ date: "2026-02-30" })),
      Story.when(new Command({ ...request, date: "2026-01-21" })),
      Story.rejected(new DateInFuture({ date: "2026-01-21", latest: "2026-01-20" })),
      Story.when(new Command({ ...request, date: "2025-12-30" })),
      Story.rejected(new DateBeforeOpening({ date: "2025-12-30", opened: "2025-12-31" })),
      Story.when(new Command({ ...request, note: "a".repeat(501) })),
      Story.rejected(new NoteTooLong({ longest: 500 })),
      Story.then(savings),
      Story.when(new Command({ ...request, date: "2025-12-31", note: "a".repeat(500) })),
      Story.then(savings, new Recorded({ ...recorded, date: "2025-12-31", note: "a".repeat(500) })),
    ),
  );

  it.effect(`${kind} in someone else's account is refused as if the account did not exist`, () =>
    story(
      ...givenEarmark,
      as(ben),
      throughAgent,
      noTimeZone,
      onPurpose,
      ...[savings.id, cash.id].flatMap((accountId) => [
        Story.when(new Command({ ...request, accountId })),
        Story.rejected(new AccountNotFound({ account: accountId, similar: [] })),
      ]),
      Story.then(savings),
    ),
  );
}
