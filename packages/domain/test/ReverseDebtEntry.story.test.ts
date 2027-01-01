import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountIsClosed } from "../src/Account/AccountIsClosed.rejection.ts";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import {
  EntryAlreadyReversed,
  EntryIsForDebt,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "../src/Account/ReverseEntry.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { DebtDetails } from "../src/Debt/DebtDetails.query.ts";
import { DebtPaid } from "../src/Debt/PayDebt.command.ts";
import {
  AccountEntryDiffers,
  DebtEntryReversed,
  LaterEntriesRemain,
  ReverseDebtEntry,
} from "../src/Debt/ReverseDebtEntry.command.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DebtWrittenOff } from "../src/Debt/WriteOffDebt.command.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { NoteTooLong } from "../src/NoteTooLong.rejection.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  carla,
  cash,
  createdContact,
  given,
  givenContact,
  givenHouseInSavings,
  handlers,
  house,
  firstDebt,
  opened,
  openedDollars,
  savings,
  startedDebt,
  throughAgent,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const date = "2026-01-15";
const by = { userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);
const inDebt = (place: number) => EntryId.make(`${firstDebt.id}:${place}`);
const givenDebt = (change: Partial<DebtStarted> = {}) =>
  [
    ...at("2026-01-20T08:00:00Z"),
    ...givenContact(carla, new ContactCreated(createdContact)),
    Story.given(firstDebt, new DebtStarted({ ...startedDebt, ...change })),
  ] as const;
const anaAsks = [as(ana), throughAgent] as const;

const paid = {
  ...by,
  debtId: firstDebt.id,
  ownerId: ana,
  amount: 30_000,
  outstandingAfter: 70_000,
  date,
};
const reversed = { ...by, ownerId: ana, date };

/** Carla paid PHP 300.00 back as USD 5.20. */
const givenPaymentInDollars = [
  ...givenDebt(),
  ...given(cash, new AccountOpened(openedDollars)),
  Story.given(
    firstDebt,
    new DebtPaid({
      ...paid,
      otherSide: { accountId: cash.id, entryId: inCash(2), amount: 520 },
    }),
  ),
  Story.given(
    cash,
    new MoneyInRecorded({
      ...by,
      amount: 520,
      balanceAfter: 10_520,
      debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: 30_000 },
      date,
    }),
  ),
] as const;

it.effect("a payment without an account is reversed on the debt alone, on its own date", () =>
  story(
    ...givenDebt(),
    Story.given(firstDebt, new DebtPaid(paid)),
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), note: "Wrong debt" })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        reverses: inDebt(2),
        change: 30_000,
        outstandingAfter: 100_000,
        note: "Wrong debt",
      }),
    ),
    Story.replied({
      command: "ReverseDebtEntry",
      input: { entryId: inDebt(2), note: "Wrong debt" },
      notTakenBack: 0,
    }),
    Story.query(DebtDetails, { debtId: firstDebt.id }, ({ outstanding, entries: [latest] }) => {
      expect(outstanding).toBe(100_000);
      expect(latest).toMatchObject({
        entryId: inDebt(3),
        kind: "debtEntryReversed",
        amount: 30_000,
        reverses: inDebt(2),
      });
    }),
  ),
);

it.effect("a payment through an account is reversed on both, each by its own amount", () =>
  story(
    ...givenPaymentInDollars,
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), accountEntryId: inCash(2) })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        reverses: inDebt(2),
        change: 30_000,
        outstandingAfter: 100_000,
        otherSide: { accountId: cash.id, entryId: inCash(3), amount: -520 },
      }),
    ),
    Story.then(
      cash,
      new EntryReversed({
        ...by,
        date,
        reverses: inCash(2),
        change: -520,
        balanceAfter: 10_000,
        debt: { debtId: firstDebt.id, entryId: inDebt(3), amount: 30_000 },
      }),
    ),
    Story.replied({
      command: "ReverseDebtEntry",
      input: { entryId: inDebt(2), accountEntryId: inCash(2) },
      notTakenBack: 0,
    }),
    Story.query(AccountDetails, { account: cash.id }, { balance: 10_000 }),
    // A retry has to learn the account again, so this comes before that it was already reversed.
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2) })),
    Story.rejected(new AccountEntryDiffers({ entryId: inDebt(2), accountEntryId: inCash(2) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), accountEntryId: inCash(2) })),
    Story.rejected(new EntryAlreadyReversed({ entryId: inDebt(2), reversedBy: inDebt(3) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(3), accountEntryId: inCash(3) })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        reverses: inDebt(3),
        change: -30_000,
        outstandingAfter: 70_000,
        otherSide: { accountId: cash.id, entryId: inCash(4), amount: 520 },
      }),
    ),
    Story.then(
      cash,
      new EntryReversed({
        ...by,
        date,
        reverses: inCash(3),
        change: 520,
        balanceAfter: 10_520,
        debt: { debtId: firstDebt.id, entryId: inDebt(4), amount: -30_000 },
      }),
    ),
  ),
);

it.effect("an account's part in a debt is never reversed alone", () =>
  story(
    ...givenPaymentInDollars,
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inCash(2) })),
    Story.rejected(new EntryIsForDebt({ entryId: inCash(2), debtEntryId: inDebt(2) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2) })),
    Story.rejected(new AccountEntryDiffers({ entryId: inDebt(2), accountEntryId: inCash(2) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), accountEntryId: inCash(1) })),
    Story.rejected(new AccountEntryDiffers({ entryId: inDebt(2), accountEntryId: inCash(2) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(1), accountEntryId: inCash(2) })),
    Story.rejected(new AccountEntryDiffers({ entryId: inDebt(1) })),
    Story.then(firstDebt),
    Story.then(cash),
  ),
);

it.effect("what lending took from a goal goes back to it, and no longer counts as spent", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenHouseInSavings,
    ...givenDebt({
      amount: 50_000,
      date,
      otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 50_000 },
      goalId: house.id,
    }),
    Story.given(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 50_000,
        balanceAfter: 100_050,
        earmark: {
          goalId: house.id,
          change: -50_000,
          heldAfter: 30_000,
          earmarkedAfter: 30_000,
        },
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 50_000 },
        date,
      }),
    ),
    ...anaAsks,
    Story.query(
      GoalDetails,
      { goal: "House" },
      { totals: [{ currency: opened.currency, decimals: 2, held: 30_000, spent: 50_000 }] },
    ),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(1), accountEntryId: inSavings(3) })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        reverses: inDebt(1),
        change: -50_000,
        outstandingAfter: 0,
        otherSide: { accountId: savings.id, entryId: inSavings(4), amount: 50_000 },
      }),
    ),
    Story.then(
      savings,
      new EntryReversed({
        ...by,
        date,
        reverses: inSavings(3),
        change: 50_000,
        balanceAfter: 150_050,
        earmark: {
          goalId: house.id,
          change: 50_000,
          notTakenBack: 0,
          heldAfter: 80_000,
          earmarkedAfter: 80_000,
        },
        debt: { debtId: firstDebt.id, entryId: inDebt(2), amount: -50_000 },
      }),
    ),
    Story.query(
      GoalDetails,
      { goal: "House" },
      { totals: [{ currency: opened.currency, decimals: 2, held: 80_000, spent: 0 }] },
    ),
    Story.query(DebtDetails, { debtId: firstDebt.id }, { outstanding: 0, settled: true }),
  ),
);

it.effect("reversing a write-off opens the debt again", () =>
  story(
    ...givenDebt(),
    Story.given(firstDebt, new DebtWrittenOff({ ...reversed, amount: 100_000 })),
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2) })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        reverses: inDebt(2),
        change: 100_000,
        outstandingAfter: 100_000,
      }),
    ),
    Story.query(DebtDetails, { debtId: firstDebt.id }, { outstanding: 100_000, settled: false }),
  ),
);

it.effect("the start of a debt can't be reversed while a payment counts on it", () =>
  story(
    ...givenDebt(),
    Story.given(firstDebt, new DebtPaid(paid)),
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(1) })),
    Story.rejected(new LaterEntriesRemain({ outstanding: 70_000, change: -100_000 })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2) })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        reverses: inDebt(2),
        change: 30_000,
        outstandingAfter: 100_000,
      }),
    ),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(1) })),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...reversed,
        date: "2026-01-10",
        reverses: inDebt(1),
        change: -100_000,
        outstandingAfter: 0,
      }),
    ),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2) })),
    Story.rejected(new EntryAlreadyReversed({ entryId: inDebt(2), reversedBy: inDebt(3) })),
  ),
);

it.effect("a debt's entry can't be reversed once the account it went through is closed", () =>
  story(
    ...givenPaymentInDollars,
    Story.given(cash, new AccountClosed(by)),
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), accountEntryId: inCash(2) })),
    Story.rejected(new AccountIsClosed({ accountId: cash.id })),
    Story.then(firstDebt),
  ),
);

const nowhere = EntryId.make("nothing");
for (const [what, user, change, refusal] of [
  ["an entry the debt doesn't have", ana, { entryId: inDebt(9) }, { entryId: inDebt(9) }],
  ["an ID that isn't an entry's", ana, { entryId: nowhere }, { entryId: nowhere }],
  ["another user's debt", ben, { entryId: inDebt(1) }, { entryId: inDebt(1) }],
] as const) {
  it.effect(`nothing is reversed for ${what}`, () =>
    story(
      ...givenDebt(),
      as(user),
      throughAgent,
      Story.when(new ReverseDebtEntry(change)),
      Story.rejected(new EntryNotFound(refusal)),
      Story.then(firstDebt),
    ),
  );
}

it.effect("the note of a reversal has the same limit as any other", () =>
  story(
    ...givenDebt(),
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(1), note: "x".repeat(501) })),
    Story.rejected(new NoteTooLong({ longest: 500 })),
    Story.then(firstDebt),
  ),
);
