import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountIsClosed } from "../src/Account/AccountIsClosed.rejection.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { BalanceExceeded, MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactNotFound } from "../src/Contact/ContactNotFound.rejection.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { Currency } from "../src/Currency.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { AccountAmountDiffers } from "../src/Debt/AccountAmountDiffers.rejection.ts";
import { AccountAmountMissing } from "../src/Debt/AccountAmountMissing.rejection.ts";
import { DebtId } from "../src/Debt/Debt.id.ts";
import { DebtDetails } from "../src/Debt/DebtDetails.query.ts";
import { NoMoneyOut } from "../src/Debt/NoMoneyOut.rejection.ts";
import {
  DebtAlreadyExists,
  DebtStarted,
  InvalidDebtId,
  StartDebt,
} from "../src/Debt/StartDebt.command.ts";
import { InexactAmount } from "../src/InexactAmount.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import { NotOnePurpose } from "../src/NotOnePurpose.rejection.ts";
import { UnknownCurrency } from "../src/UnknownCurrency.rejection.ts";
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
  house,
  listedDebt,
  firstDebt,
  noTimeZone,
  opened,
  openedDollars,
  savings,
  startedDebt,
  throughAgent,
  tithes,
  trip,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const date = "2026-01-10";
const by = { userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inDebt = (place: number) => EntryId.make(`${firstDebt.id}:${place}`);
const clock = Story.clock("2026-01-20T08:00:00Z");
const givenCarla = givenContact(carla, new ContactCreated(createdContact));
const givenSavings = given(savings, new AccountOpened(opened));
const anaAsks = [as(ana), throughAgent, noTimeZone, onPurpose] as const;

const start = {
  debtId: firstDebt.id,
  contactId: carla.id,
  direction: "owedToUser",
  amount: 100_000,
  currency: "PHP",
  date,
} as const;

it.effect("a debt can start without an account, for what was already owed", () =>
  story(
    clock,
    ...givenCarla,
    ...anaAsks,
    Story.when(new StartDebt({ ...start, note: "Rent" })),
    Story.then(firstDebt, new DebtStarted({ ...startedDebt, note: "Rent" })),
    Story.replied({ command: "StartDebt", input: { ...start, note: "Rent" } }),
    Story.query(DebtDetails, { debtId: firstDebt.id }, (debt) => {
      expect(debt).toEqual({
        ...listedDebt,
        note: "Rent",
        entries: [
          {
            entryId: inDebt(1),
            kind: "debtStarted",
            amount: 100_000,
            date,
            recordedAt: "2026-01-20T08:00:00.000Z",
            note: "Rent",
            ...by,
          },
        ],
      });
    }),
  ),
);

it.effect("lending from an account is money out of it", () =>
  story(
    clock,
    ...givenCarla,
    ...givenSavings,
    ...anaAsks,
    Story.when(new StartDebt({ ...start, account: { accountId: savings.id } })),
    Story.then(
      firstDebt,
      new DebtStarted({
        ...startedDebt,
        otherSide: { accountId: savings.id, entryId: inSavings(2), amount: 100_000 },
      }),
    ),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 100_000,
        balanceAfter: 50_050,
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 100_000 },
        date,
      }),
    ),
    Story.replied({
      command: "StartDebt",
      input: { ...start, accountId: savings.id, accountAmount: 100_000 },
    }),
    Story.query(AccountDetails, { account: savings.id }, { balance: 50_050 }),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "moneyOut",
        amount: 100_000,
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 100_000 },
      });
    }),
  ),
);

it.effect("borrowing into an account is money in to it", () =>
  story(
    clock,
    ...givenCarla,
    ...givenSavings,
    ...anaAsks,
    Story.when(
      new StartDebt({ ...start, direction: "owedByUser", account: { accountId: savings.id } }),
    ),
    Story.then(
      firstDebt,
      new DebtStarted({
        ...startedDebt,
        direction: "owedByUser",
        otherSide: { accountId: savings.id, entryId: inSavings(2), amount: 100_000 },
      }),
    ),
    Story.then(
      savings,
      new MoneyInRecorded({
        ...by,
        amount: 100_000,
        balanceAfter: 250_050,
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 100_000 },
        date,
      }),
    ),
  ),
);

it.effect("lending can take from a bucket, and from unallocated funds for what it lacks", () =>
  story(
    clock,
    ...givenCarla,
    ...givenSavings,
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(
      new StartDebt({
        ...start,
        amount: 145_000,
        date: "2026-01-16",
        account: { accountId: savings.id, bucketId: tithes.id },
      }),
    ),
    Story.then(
      firstDebt,
      new DebtStarted({
        ...startedDebt,
        amount: 145_000,
        date: "2026-01-16",
        otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 145_000 },
        bucketId: tithes.id,
      }),
    ),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 145_000,
        balanceAfter: 5_050,
        earmark: { bucketId: tithes.id, change: -140_000, heldAfter: 0, earmarkedAfter: 0 },
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 145_000 },
        date: "2026-01-16",
      }),
    ),
  ),
);

it.effect("a bucket that holds nothing in the account is still part of what was asked", () =>
  story(
    clock,
    ...givenCarla,
    ...givenSavings,
    ...anaAsks,
    Story.when(new StartDebt({ ...start, account: { accountId: savings.id, bucketId: trip.id } })),
    Story.then(
      firstDebt,
      new DebtStarted({
        ...startedDebt,
        otherSide: { accountId: savings.id, entryId: inSavings(2), amount: 100_000 },
        bucketId: trip.id,
      }),
    ),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 100_000,
        balanceAfter: 50_050,
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 100_000 },
        date,
      }),
    ),
    Story.replied({
      command: "StartDebt",
      input: { ...start, accountId: savings.id, accountAmount: 100_000, bucketId: trip.id },
      covered: { fromBucket: 0, fromUnallocated: 100_000 },
    }),
  ),
);

it.effect("a debt in another currency than the account records both real amounts", () =>
  story(
    clock,
    ...givenCarla,
    ...given(cash, new AccountOpened(openedDollars)),
    ...anaAsks,
    Story.when(new StartDebt({ ...start, account: { accountId: cash.id, amount: 1_750 } })),
    Story.then(
      firstDebt,
      new DebtStarted({
        ...startedDebt,
        otherSide: {
          accountId: cash.id,
          entryId: EntryId.make(`${cash.id}:2`),
          amount: 1_750,
        },
      }),
    ),
    Story.then(
      cash,
      new MoneyOutRecorded({
        ...by,
        amount: 1_750,
        balanceAfter: 8_250,
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 100_000 },
        date,
      }),
    ),
  ),
);

const notAnId = DebtId.make("debt");
const nowhere = AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7aff");
for (const [what, change, refusal] of [
  ["nothing owed", { amount: 0 }, new AmountNotPositive({ amount: 0 })],
  ["part of the smallest unit", { amount: 0.5 }, new InexactAmount({ amount: 0.5 })],
  ["an unknown currency", { currency: "ABC" }, new UnknownCurrency({ currency: "ABC" })],
  ["an ID that isn't a UUID", { debtId: notAnId }, new InvalidDebtId({ debtId: notAnId })],
  ["a date that doesn't exist", { date: "2026-02-30" }, new InvalidDate({ date: "2026-02-30" })],
  [
    "a date in the future",
    { date: "2026-02-01" },
    new DateInFuture({ date: "2026-02-01", latest: "2026-01-20" }),
  ],
  ["a note that is too long", { note: "x".repeat(501) }, new NoteTooLong({ longest: 500 })],
  [
    "more than the account holds",
    { amount: 150_051, account: { accountId: savings.id } },
    new BalanceExceeded({ balance: 150_050, amount: 150_051 }),
  ],
  [
    "an account the user doesn't have",
    { account: { accountId: nowhere } },
    new AccountNotFound({ account: nowhere, similar: [] }),
  ],
  [
    "a date before the account opened",
    { date: "2025-12-30", account: { accountId: savings.id } },
    new DateBeforeOpening({ date: "2025-12-30", opened: "2025-12-31" }),
  ],
  [
    "another amount in an account of the same currency",
    { account: { accountId: savings.id, amount: 90_000 } },
    new AccountAmountDiffers({ amount: 100_000, accountAmount: 90_000 }),
  ],
  [
    "no amount in an account of another currency",
    { currency: "USD", account: { accountId: savings.id } },
    new AccountAmountMissing({
      debtCurrency: Currency.make("USD"),
      accountCurrency: Currency.make("PHP"),
    }),
  ],
  [
    "a bucket and a goal at once",
    { account: { accountId: savings.id, bucketId: tithes.id, goalId: house.id } },
    new NotOnePurpose(),
  ],
  [
    "a bucket for money that arrives",
    { direction: "owedByUser", account: { accountId: savings.id, bucketId: tithes.id } },
    new NoMoneyOut(),
  ],
] as const) {
  it.effect(`a debt can't start with ${what}`, () =>
    story(
      clock,
      ...givenCarla,
      ...givenSavings,
      ...anaAsks,
      Story.when(new StartDebt({ ...start, ...change })),
      Story.rejected(refusal),
      Story.then(firstDebt),
      Story.then(savings),
    ),
  );
}

it.effect("a debt can't go through a closed account", () =>
  story(
    clock,
    ...givenCarla,
    ...givenSavings,
    Story.given(savings, new AccountClosed(by)),
    ...anaAsks,
    Story.when(new StartDebt({ ...start, account: { accountId: savings.id } })),
    Story.rejected(new AccountIsClosed({ accountId: savings.id })),
    Story.then(firstDebt),
  ),
);

it.effect("a debt is with one of the user's own contacts", () =>
  story(
    clock,
    ...givenCarla,
    as(ben),
    throughAgent,
    noTimeZone,
    onPurpose,
    Story.when(new StartDebt(start)),
    Story.rejected(new ContactNotFound({ contact: carla.id, similar: [] })),
    Story.then(firstDebt),
  ),
);

it.effect("a debt's ID can't be used for another one", () =>
  story(
    clock,
    ...givenCarla,
    Story.given(firstDebt, new DebtStarted(startedDebt)),
    ...anaAsks,
    Story.when(new StartDebt({ ...start, amount: 50_000 })),
    Story.rejected(new DebtAlreadyExists({ debtId: firstDebt.id })),
    Story.then(firstDebt),
  ),
);
