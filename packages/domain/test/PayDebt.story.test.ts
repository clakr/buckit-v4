import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { BalanceExceeded, MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { BucketClosedInAccount } from "../src/Bucket/BucketClosedInAccount.event.ts";
import { BucketIsClosed } from "../src/Bucket/BucketIsClosed.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { AccountAmountMissing } from "../src/Debt/AccountAmountMissing.rejection.ts";
import { DateBeforeDebt } from "../src/Debt/DateBeforeDebt.rejection.ts";
import { DebtDetails } from "../src/Debt/DebtDetails.query.ts";
import { DebtIsSettled } from "../src/Debt/DebtIsSettled.rejection.ts";
import { DebtList } from "../src/Debt/DebtList.query.ts";
import { DebtNotFound } from "../src/Debt/DebtNotFound.rejection.ts";
import { NoMoneyOut } from "../src/Debt/NoMoneyOut.rejection.ts";
import { DebtPaid, OutstandingExceeded, PayDebt } from "../src/Debt/PayDebt.command.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DebtWrittenOff, WriteOffDebt } from "../src/Debt/WriteOffDebt.command.ts";
import {
  agent,
  ana,
  as,
  ben,
  carla,
  cash,
  createdContact,
  given,
  givenContact,
  givenTithesInSavings,
  handlers,
  listedDebt,
  firstDebt,
  noTimeZone,
  opened,
  openedDollars,
  savings,
  startedDebt,
  throughAgent,
  tithes,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const date = "2026-01-15";
const by = { userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inDebt = (place: number) => EntryId.make(`${firstDebt.id}:${place}`);
const givenDebt = (change: Partial<DebtStarted> = {}) =>
  [
    Story.clock("2026-01-20T08:00:00Z"),
    ...givenContact(carla, new ContactCreated(createdContact)),
    Story.given(firstDebt, new DebtStarted({ ...startedDebt, ...change })),
  ] as const;
const givenSavings = given(savings, new AccountOpened(opened));
const anaAsks = [as(ana), throughAgent, noTimeZone, onPurpose] as const;

const pay = { debtId: firstDebt.id, amount: 30_000, date };
const paid = {
  ...by,
  debtId: firstDebt.id,
  ownerId: ana,
  amount: 30_000,
  outstandingAfter: 70_000,
  date,
};

it.effect("a payment outside any account changes only the debt", () =>
  story(
    ...givenDebt(),
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, note: "Dinner" })),
    Story.then(firstDebt, new DebtPaid({ ...paid, note: "Dinner" })),
    Story.replied({ command: "PayDebt", input: { ...pay, note: "Dinner" } }),
    Story.query(DebtDetails, { debtId: firstDebt.id }, (debt) => {
      expect(debt).toMatchObject({ outstanding: 70_000, settled: false });
      expect(debt.entries).toMatchObject([
        { entryId: inDebt(2), kind: "debtPaid", amount: 30_000, note: "Dinner" },
        { entryId: inDebt(1), kind: "debtStarted", amount: 100_000 },
      ]);
    }),
  ),
);

it.effect("what a contact pays back into an account is money in to it", () =>
  story(
    ...givenDebt(),
    ...givenSavings,
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, account: { accountId: savings.id } })),
    Story.then(
      firstDebt,
      new DebtPaid({
        ...paid,
        otherSide: { accountId: savings.id, entryId: inSavings(2), amount: 30_000 },
      }),
    ),
    Story.then(
      savings,
      new MoneyInRecorded({
        ...by,
        amount: 30_000,
        balanceAfter: 180_050,
        debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: 30_000 },
        date,
      }),
    ),
    Story.replied({
      command: "PayDebt",
      input: { ...pay, accountId: savings.id, accountAmount: 30_000 },
    }),
    Story.query(AccountDetails, { account: savings.id }, { balance: 180_050 }),
    Story.query(DebtDetails, { debtId: firstDebt.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "debtPaid",
        otherSide: {
          accountId: savings.id,
          name: "BPI Savings",
          entryId: inSavings(2),
          amount: 30_000,
        },
      });
    }),
  ),
);

it.effect("what the user pays back from an account is money out, and can name a bucket", () =>
  story(
    ...givenDebt({ direction: "owedByUser" }),
    ...givenSavings,
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, account: { accountId: savings.id, bucketId: tithes.id } })),
    Story.then(
      firstDebt,
      new DebtPaid({
        ...paid,
        otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 30_000 },
        bucketId: tithes.id,
      }),
    ),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 30_000,
        balanceAfter: 120_050,
        earmark: {
          bucketId: tithes.id,
          change: -30_000,
          heldAfter: 110_000,
          earmarkedAfter: 110_000,
        },
        debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: 30_000 },
        date,
      }),
    ),
    Story.replied({
      command: "PayDebt",
      input: { ...pay, accountId: savings.id, accountAmount: 30_000, bucketId: tithes.id },
      covered: { fromBucket: 30_000, fromUnallocated: 0 },
    }),
  ),
);

it.effect("a payment that exceeds unallocated funds leaves the account over-earmarked", () =>
  story(
    ...givenDebt({ direction: "owedByUser" }),
    ...givenSavings,
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, account: { accountId: savings.id } })),
    Story.then(
      firstDebt,
      new DebtPaid({
        ...paid,
        otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 30_000 },
      }),
    ),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 30_000,
        balanceAfter: 120_050,
        debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: 30_000 },
        date,
      }),
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { overEarmarked: true, unallocated: -19_950 },
    ),
  ),
);

it.effect("a payment into an account of another currency records both real amounts", () =>
  story(
    ...givenDebt(),
    ...given(cash, new AccountOpened(openedDollars)),
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, account: { accountId: cash.id, amount: 520 } })),
    Story.then(
      firstDebt,
      new DebtPaid({
        ...paid,
        otherSide: { accountId: cash.id, entryId: EntryId.make(`${cash.id}:2`), amount: 520 },
      }),
    ),
    Story.then(
      cash,
      new MoneyInRecorded({
        ...by,
        amount: 520,
        balanceAfter: 10_520,
        debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: 30_000 },
        date,
      }),
    ),
  ),
);

it.effect("a debt paid in full is settled and leaves the list, but can still be read", () =>
  story(
    ...givenDebt(),
    ...anaAsks,
    Story.query(DebtList, {}, [listedDebt]),
    Story.when(new PayDebt({ ...pay, amount: 100_000 })),
    Story.then(firstDebt, new DebtPaid({ ...paid, amount: 100_000, outstandingAfter: 0 })),
    Story.query(DebtList, {}, []),
    Story.query(DebtList, { includeSettled: true }, [
      { ...listedDebt, outstanding: 0, settled: true },
    ]),
    Story.query(DebtDetails, { debtId: firstDebt.id }, { outstanding: 0, settled: true }),
    Story.when(new PayDebt(pay)),
    Story.rejected(new DebtIsSettled({ debtId: firstDebt.id })),
    Story.when(new WriteOffDebt({ debtId: firstDebt.id, date })),
    Story.rejected(new DebtIsSettled({ debtId: firstDebt.id })),
  ),
);

for (const [what, change, refusal] of [
  [
    "more than is outstanding",
    { amount: 100_001 },
    new OutstandingExceeded({ outstanding: 100_000, amount: 100_001 }),
  ],
  ["nothing", { amount: 0 }, new AmountNotPositive({ amount: 0 })],
  [
    "a date before the debt started",
    { date: "2026-01-09" },
    new DateBeforeDebt({ date: "2026-01-09", started: "2026-01-10" }),
  ],
  [
    "a date in the future",
    { date: "2026-02-01" },
    new DateInFuture({ date: "2026-02-01", latest: "2026-01-20" }),
  ],
  [
    "a bucket, when the money arrives",
    { account: { accountId: savings.id, bucketId: tithes.id } },
    new NoMoneyOut(),
  ],
  [
    "no amount for an account of another currency",
    { account: { accountId: cash.id } },
    new AccountAmountMissing({
      debtCurrency: startedDebt.currency,
      accountCurrency: openedDollars.currency,
    }),
  ],
] as const) {
  it.effect(`a payment is refused with ${what}`, () =>
    story(
      ...givenDebt(),
      ...givenSavings,
      ...given(cash, new AccountOpened(openedDollars)),
      ...anaAsks,
      Story.when(new PayDebt({ ...pay, ...change })),
      Story.rejected(refusal),
      Story.then(firstDebt),
      Story.then(savings),
    ),
  );
}

it.effect("a user can't pay back more than the account holds", () =>
  story(
    ...givenDebt({ direction: "owedByUser", amount: 200_000 }),
    ...givenSavings,
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, amount: 160_000, account: { accountId: savings.id } })),
    Story.rejected(new BalanceExceeded({ balance: 150_050, amount: 160_000 })),
    Story.then(firstDebt),
  ),
);

it.effect("a payment can't come from a bucket that was closed in the account", () =>
  story(
    ...givenDebt({ direction: "owedByUser" }),
    ...givenSavings,
    Story.given(savings, new BucketClosedInAccount({ bucketId: tithes.id })),
    ...anaAsks,
    Story.when(new PayDebt({ ...pay, account: { accountId: savings.id, bucketId: tithes.id } })),
    Story.rejected(new BucketIsClosed({ bucketId: tithes.id })),
    Story.then(firstDebt),
  ),
);

it.effect("nobody can pay, write off or read another user's debt", () =>
  story(
    ...givenDebt(),
    as(ben),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new PayDebt(pay)),
    Story.rejected(new DebtNotFound({ debtId: firstDebt.id })),
    Story.when(new WriteOffDebt({ debtId: firstDebt.id, date })),
    Story.rejected(new DebtNotFound({ debtId: firstDebt.id })),
    Story.query(DebtDetails, { debtId: firstDebt.id }),
    Story.rejected(new DebtNotFound({ debtId: firstDebt.id })),
    Story.query(DebtList, { includeSettled: true }, []),
  ),
);

it.effect("a write-off ends what remains of a debt without any money moving", () =>
  story(
    ...givenDebt(),
    Story.given(firstDebt, new DebtPaid(paid)),
    ...anaAsks,
    Story.when(new WriteOffDebt({ debtId: firstDebt.id, date: "2026-01-20", note: "Birthday" })),
    Story.then(
      firstDebt,
      new DebtWrittenOff({
        ...by,
        ownerId: ana,
        amount: 70_000,
        date: "2026-01-20",
        note: "Birthday",
      }),
    ),
    Story.query(DebtDetails, { debtId: firstDebt.id }, { outstanding: 0, settled: true }),
  ),
);

it.effect("a write-off can't be dated before the debt started", () =>
  story(
    ...givenDebt(),
    ...anaAsks,
    Story.when(new WriteOffDebt({ debtId: firstDebt.id, date: "2026-01-09" })),
    Story.rejected(new DateBeforeDebt({ date: "2026-01-09", started: "2026-01-10" })),
    Story.then(firstDebt),
  ),
);
