import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "../src/Account/BalanceTooLarge.rejection.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { BalanceExceeded, MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { EarmarkExceeded } from "../src/Account/ReleaseEarmark.command.ts";
import {
  ArrivedAmountDiffers,
  ArrivedAmountMissing,
  SameAccount,
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "../src/Account/TransferMoney.command.ts";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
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
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const request = {
  fromAccountId: savings.id,
  toAccountId: cash.id,
  amount: 20_000,
  date: "2026-01-15",
};
const id = (account: typeof savings, place: number) => EntryId.make(`${account.id}:${place}`);

/** Savings holds PHP 1,500.50 and cash PHP 100.00. */
const givenAccounts = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 10_000 })),
] as const;
/** Cash holds USD 100.00 instead. */
const givenCurrencies = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...given(cash, new AccountOpened(openedDollars)),
] as const;
const forBucket = { ...request, bucketId: tithes.id };
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

const sent = new TransferSent({
  ...entry,
  amount: 20_000,
  balanceAfter: 130_050,
  otherSide: { entryId: id(cash, 2), accountId: cash.id, amount: 20_000 },
});
const received = new TransferReceived({
  ...entry,
  amount: 20_000,
  balanceAfter: 30_000,
  otherSide: { entryId: id(savings, 2), accountId: savings.id, amount: 20_000 },
});

it.effect("a transfer takes its amount from one account and adds it to the other", () =>
  story(
    ...givenAccounts,
    ...anaAsks,
    Story.when(new TransferMoney(request)),
    Story.then(savings, sent),
    Story.then(cash, received),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: 130_050, unallocated: 130_050 },
    ),
    Story.query(AccountDetails, { account: cash.id }, { balance: 30_000, unallocated: 30_000 }),
  ),
);

it.effect("a transfer is listed on both accounts, as neither money in nor money out", () =>
  story(
    ...givenAccounts,
    Story.given(savings, sent),
    Story.given(cash, received),
    as(ana),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        entryId: id(savings, 2),
        kind: "transferOut",
        amount: 20_000,
        otherSide: { entryId: id(cash, 2), accountId: cash.id, amount: 20_000 },
      });
    }),
    Story.query(EntryList, { account: cash.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        entryId: id(cash, 2),
        kind: "transferIn",
        amount: 20_000,
        otherSide: { entryId: id(savings, 2), accountId: savings.id, amount: 20_000 },
      });
    }),
  ),
);

it.effect(
  "between currencies, the amount that left and the amount that arrived are both recorded",
  () =>
    story(
      ...givenCurrencies,
      ...anaAsks,
      Story.when(new TransferMoney({ ...request, amount: 116_000, amountArrived: 2_000 })),
      Story.then(
        savings,
        new TransferSent({
          ...entry,
          amount: 116_000,
          balanceAfter: 34_050,
          otherSide: { entryId: id(cash, 2), accountId: cash.id, amount: 2_000 },
        }),
      ),
      Story.then(
        cash,
        new TransferReceived({
          ...entry,
          amount: 2_000,
          balanceAfter: 12_000,
          otherSide: { entryId: id(savings, 2), accountId: savings.id, amount: 116_000 },
        }),
      ),
    ),
);

it.effect("between currencies, a transfer without the amount that arrived is refused", () =>
  story(
    ...givenCurrencies,
    ...anaAsks,
    Story.when(new TransferMoney(request)),
    Story.rejected(
      new ArrivedAmountMissing({
        fromCurrency: Currency.make("PHP"),
        toCurrency: Currency.make("USD"),
      }),
    ),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect(
  "within one currency whose smallest unit changed between openings, both amounts are needed",
  () =>
    story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...given(savings, new AccountOpened(opened)),
      ...given(
        cash,
        new AccountOpened({ ...opened, name: "Cash", decimals: 0, openingBalance: 100 }),
      ),
      ...anaAsks,
      Story.when(new TransferMoney(request)),
      Story.rejected(
        new ArrivedAmountMissing({ fromCurrency: opened.currency, toCurrency: opened.currency }),
      ),
      Story.when(new TransferMoney({ ...request, amountArrived: 200 })),
      Story.then(
        savings,
        new TransferSent({ ...sent, otherSide: { ...sent.otherSide, amount: 200 } }),
      ),
      Story.then(cash, new TransferReceived({ ...received, amount: 200, balanceAfter: 300 })),
    ),
);

it.effect(
  "within one currency, the amount that arrived can be given only when it is the same",
  () =>
    story(
      ...givenAccounts,
      ...anaAsks,
      Story.when(new TransferMoney({ ...request, amountArrived: 19_975 })),
      Story.rejected(new ArrivedAmountDiffers({ amount: 20_000, amountArrived: 19_975 })),
      Story.then(savings),
      Story.then(cash),
      Story.when(new TransferMoney({ ...request, amountArrived: 20_000 })),
      Story.then(savings, sent),
      Story.then(cash, received),
    ),
);

it.effect("a transfer can take the whole balance but not more", () =>
  story(
    ...givenAccounts,
    ...anaAsks,
    Story.when(new TransferMoney({ ...request, amount: 150_051 })),
    Story.rejected(new BalanceExceeded({ balance: 150_050, amount: 150_051 })),
    Story.then(savings),
    Story.then(cash),
    Story.when(new TransferMoney({ ...request, amount: 150_050 })),
    Story.then(
      savings,
      new TransferSent({
        ...entry,
        amount: 150_050,
        balanceAfter: 0,
        otherSide: { entryId: id(cash, 2), accountId: cash.id, amount: 150_050 },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...entry,
        amount: 150_050,
        balanceAfter: 160_050,
        otherSide: { entryId: id(savings, 2), accountId: savings.id, amount: 150_050 },
      }),
    ),
  ),
);

it.effect(
  "a transfer beyond unallocated funds that names no bucket is recorded, leaves every earmark behind and the account over-earmarked",
  () =>
    story(
      ...givenAccounts,
      ...givenTithesInSavings,
      ...anaAsks,
      Story.when(new TransferMoney(request)),
      Story.then(savings, sent),
      Story.then(
        cash,
        new TransferReceived({
          ...received,
          otherSide: { ...received.otherSide, entryId: id(savings, 3) },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: savings.id },
        {
          balance: 130_050,
          unallocated: -9_950,
          overEarmarked: true,
          earmarks: [forTithes(140_000)],
        },
      ),
      Story.query(AccountDetails, { account: cash.id }, { unallocated: 30_000, earmarks: [] }),
    ),
);

it.effect("a transfer that names a bucket moves its earmark with the money", () =>
  story(
    ...givenAccounts,
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new TransferMoney(forBucket)),
    Story.then(
      savings,
      new TransferSent({
        ...sent,
        earmark: {
          bucketId: tithes.id,
          change: -20_000,
          heldAfter: 120_000,
          earmarkedAfter: 120_000,
        },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...received,
        otherSide: { ...received.otherSide, entryId: id(savings, 3) },
        earmark: {
          bucketId: tithes.id,
          change: 20_000,
          heldAfter: 20_000,
          earmarkedAfter: 20_000,
        },
      }),
    ),
    Story.then(tithes, usedIn(cash)),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { balance: 130_050, unallocated: 10_050, earmarks: [forTithes(120_000)] },
    ),
    Story.query(
      AccountDetails,
      { account: cash.id },
      { balance: 30_000, unallocated: 10_000, earmarks: [forTithes(20_000)] },
    ),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "transferOut",
        earmark: { bucketId: tithes.id, change: -20_000 },
      });
    }),
    Story.query(EntryList, { account: cash.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "transferIn",
        earmark: { bucketId: tithes.id, change: 20_000 },
      });
    }),
  ),
);

it.effect("between currencies, the bucket gives what left and holds what arrived", () =>
  story(
    ...givenCurrencies,
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new TransferMoney({ ...forBucket, amount: 116_000, amountArrived: 2_000 })),
    Story.then(
      savings,
      new TransferSent({
        ...entry,
        amount: 116_000,
        balanceAfter: 34_050,
        otherSide: { entryId: id(cash, 2), accountId: cash.id, amount: 2_000 },
        earmark: {
          bucketId: tithes.id,
          change: -116_000,
          heldAfter: 24_000,
          earmarkedAfter: 24_000,
        },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...entry,
        amount: 2_000,
        balanceAfter: 12_000,
        otherSide: { entryId: id(savings, 3), accountId: savings.id, amount: 116_000 },
        earmark: { bucketId: tithes.id, change: 2_000, heldAfter: 2_000, earmarkedAfter: 2_000 },
      }),
    ),
    Story.then(tithes, usedIn(cash)),
  ),
);

it.effect(
  "a transfer that names a bucket can't carry more than the bucket holds in that account",
  () =>
    story(
      ...givenAccounts,
      ...givenTithesInSavings,
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      ...anaAsks,
      Story.when(new TransferMoney({ ...forBucket, amount: 140_001 })),
      Story.rejected(new EarmarkExceeded({ bucketId: tithes.id, held: 140_000, amount: 140_001 })),
      Story.when(new TransferMoney({ ...forBucket, bucketId: trip.id })),
      Story.rejected(new EarmarkExceeded({ bucketId: trip.id, held: 0, amount: 20_000 })),
      Story.when(new TransferMoney({ ...forBucket, amount: 150_051 })),
      Story.rejected(new BalanceExceeded({ balance: 150_050, amount: 150_051 })),
      Story.then(savings),
      Story.then(cash),
    ),
);

it.effect(
  "an earmark can arrive in an over-earmarked account, on top of what the bucket holds there",
  () => {
    const spentTo = (balanceAfter: number, amount: number) =>
      new MoneyOutRecorded({ ...entry, amount, balanceAfter });
    return story(
      ...givenAccounts,
      ...givenTithesInSavings,
      Story.given(
        cash,
        new MoneyEarmarked({
          ...entry,
          bucketId: tithes.id,
          amount: 10_000,
          heldAfter: 10_000,
          earmarkedAfter: 10_000,
        }),
        spentTo(4_000, 6_000),
      ),
      Story.given(tithes, usedIn(cash)),
      ...anaAsks,
      Story.when(new TransferMoney(forBucket)),
      Story.then(
        savings,
        new TransferSent({
          ...sent,
          otherSide: { ...sent.otherSide, entryId: id(cash, 4) },
          earmark: {
            bucketId: tithes.id,
            change: -20_000,
            heldAfter: 120_000,
            earmarkedAfter: 120_000,
          },
        }),
      ),
      Story.then(
        cash,
        new TransferReceived({
          ...received,
          balanceAfter: 24_000,
          otherSide: { ...received.otherSide, entryId: id(savings, 3) },
          earmark: {
            bucketId: tithes.id,
            change: 20_000,
            heldAfter: 30_000,
            earmarkedAfter: 30_000,
          },
        }),
      ),
      Story.query(
        AccountDetails,
        { account: cash.id },
        { unallocated: -6_000, overEarmarked: true, earmarks: [forTithes(30_000)] },
      ),
    );
  },
);

it.effect("a transfer that names a bucket answers with the bucket too", () =>
  story(
    ...givenAccounts,
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new TransferMoney({ ...forBucket, amount: 140_000 })),
    Story.replied({
      command: "TransferMoney",
      input: {
        fromAccountId: savings.id,
        toAccountId: cash.id,
        amount: 140_000,
        amountArrived: 140_000,
        bucketId: tithes.id,
        date: "2026-01-15",
      },
    }),
    Story.then(
      savings,
      new TransferSent({
        ...sent,
        amount: 140_000,
        balanceAfter: 10_050,
        otherSide: { ...sent.otherSide, amount: 140_000 },
        earmark: { bucketId: tithes.id, change: -140_000, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...received,
        amount: 140_000,
        balanceAfter: 150_000,
        otherSide: { entryId: id(savings, 3), accountId: savings.id, amount: 140_000 },
        earmark: {
          bucketId: tithes.id,
          change: 140_000,
          heldAfter: 140_000,
          earmarkedAfter: 140_000,
        },
      }),
    ),
    Story.then(tithes, usedIn(cash)),
  ),
);

it.effect("a transfer that names a bucket the user doesn't have is refused", () =>
  story(
    ...givenAccounts,
    ...anaAsks,
    Story.when(new TransferMoney({ ...forBucket, bucketId: trip.id })),
    Story.rejected(new BucketNotFound({ bucket: trip.id, similar: [] })),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect("a transfer to the same account is refused", () =>
  story(
    ...givenAccounts,
    ...anaAsks,
    Story.when(new TransferMoney({ ...request, toAccountId: savings.id })),
    Story.rejected(new SameAccount()),
    Story.then(savings),
  ),
);

it.effect("a transfer that would make the receiving balance inexact is refused", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...given(savings, new AccountOpened(opened)),
    ...given(
      cash,
      new AccountOpened({ ...opened, name: "Cash", openingBalance: Number.MAX_SAFE_INTEGER }),
    ),
    ...anaAsks,
    Story.when(new TransferMoney(request)),
    Story.rejected(new BalanceTooLarge({ balance: Number.MAX_SAFE_INTEGER, amount: 20_000 })),
    Story.then(savings),
    Story.then(cash),
  ),
);

it.effect(
  "a transfer that names a bucket is refused when the receiving account couldn't hold its earmarks exactly",
  () => {
    const most = Number.MAX_SAFE_INTEGER;
    return story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...given(savings, new AccountOpened(opened)),
      ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: most })),
      ...givenTithesInSavings,
      Story.given(
        cash,
        new MoneyEarmarked({
          ...entry,
          bucketId: tithes.id,
          amount: most,
          heldAfter: most,
          earmarkedAfter: most,
        }),
        new MoneyOutRecorded({ ...entry, amount: most, balanceAfter: 0 }),
      ),
      ...anaAsks,
      Story.when(new TransferMoney(forBucket)),
      Story.rejected(new BalanceTooLarge({ balance: 0, amount: 20_000 })),
      Story.then(savings),
      Story.then(cash),
    );
  },
);

it.effect(
  "a transfer from or to someone else's account is refused as if the account did not exist",
  () =>
    story(
      Story.clock("2026-01-20T08:00:00Z"),
      ...given(savings, new AccountOpened(opened)),
      ...given(cash, new AccountOpened({ ...opened, ownerId: ben, userId: ben, name: "Cash" })),
      ...anaAsks,
      Story.when(new TransferMoney(request)),
      Story.rejected(new AccountNotFound({ account: cash.id, similar: [] })),
      Story.when(
        new TransferMoney({ ...request, fromAccountId: cash.id, toAccountId: savings.id }),
      ),
      Story.rejected(new AccountNotFound({ account: cash.id, similar: [] })),
      Story.then(savings),
      Story.then(cash),
    ),
);

it.effect("a transfer before either account's opening date is refused", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: "Cash", date: "2026-01-16" })),
    ...anaAsks,
    Story.when(new TransferMoney(request)),
    Story.rejected(new DateBeforeOpening({ date: "2026-01-15", opened: "2026-01-16" })),
    Story.when(new TransferMoney({ ...request, fromAccountId: cash.id, toAccountId: savings.id })),
    Story.rejected(new DateBeforeOpening({ date: "2026-01-15", opened: "2026-01-16" })),
    Story.then(savings),
    Story.then(cash),
  ),
);

const inexact = Number.MAX_SAFE_INTEGER + 1;
for (const [what, input, refusal] of [
  ["an amount of zero", { amount: 0 }, new AmountNotPositive({ amount: 0 })],
  ["half a cent", { amount: 0.5 }, new InexactAmount({ amount: 0.5 })],
  ["nothing arriving", { amountArrived: 0 }, new AmountNotPositive({ amount: 0 })],
  [
    "an inexact amount arriving",
    { amountArrived: inexact },
    new InexactAmount({ amount: inexact }),
  ],
  ["a date that doesn't exist", { date: "2026-02-30" }, new InvalidDate({ date: "2026-02-30" })],
  [
    "a date in the future",
    { date: "2026-01-21" },
    new DateInFuture({ date: "2026-01-21", latest: "2026-01-20" }),
  ],
  ["a note of 501 characters", { note: "a".repeat(501) }, new NoteTooLong({ longest: 500 })],
] as const) {
  it.effect(`a transfer with ${what} is refused`, () =>
    story(
      ...givenCurrencies,
      ...anaAsks,
      Story.when(new TransferMoney({ ...request, amountArrived: 350, ...input })),
      Story.rejected(refusal),
      Story.then(savings),
      Story.then(cash),
    ),
  );
}

it.effect(
  "a transfer answers with what it recorded, and sending it again records nothing new",
  () => {
    const { date, ...moved } = request;
    const recorded = {
      command: "TransferMoney",
      input: { ...moved, amountArrived: 20_000, date, note: "Allowance" },
    };
    const noted = new TransferMoney({ ...request, note: "Allowance" });
    return story(
      ...givenAccounts,
      ...anaAsks,
      Story.when(noted, { commandId: "request-1" }),
      Story.replied(recorded),
      Story.then(savings, new TransferSent({ ...sent, note: "Allowance" })),
      Story.then(cash, new TransferReceived({ ...received, note: "Allowance" })),
      Story.when(noted, { commandId: "request-1" }),
      Story.replied(recorded),
      Story.then(savings),
      Story.then(cash),
    );
  },
);
