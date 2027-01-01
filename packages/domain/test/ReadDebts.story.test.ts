import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { EntryId } from "../src/Account/Entry.id.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { ActivityLog } from "../src/Activity/ActivityLog.query.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactList } from "../src/Contact/ContactList.query.ts";
import { ContactNotFound } from "../src/Contact/ContactNotFound.rejection.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { ContactRenamed } from "../src/Contact/RenameContact.command.ts";
import { Currency } from "../src/Currency.ts";
import { Debt } from "../src/Debt/Debt.aggregate.ts";
import { DebtId } from "../src/Debt/Debt.id.ts";
import { DebtList } from "../src/Debt/DebtList.query.ts";
import { DebtPaid } from "../src/Debt/PayDebt.command.ts";
import { DebtEntryReversed } from "../src/Debt/ReverseDebtEntry.command.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DebtWrittenOff } from "../src/Debt/WriteOffDebt.command.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import {
  agent,
  ana,
  as,
  ben,
  carla,
  createdContact,
  dan,
  given,
  givenContact,
  handlers,
  listedDebt,
  firstDebt,
  opened,
  otherDebt,
  savings,
  startedDebt,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const php = { currency: startedDebt.currency, decimals: 2 };
const qar = { currency: Currency.make("QAR"), decimals: 2 };
const thirdDebt = Debt.ref(DebtId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7e03"));
const settledDebt = Debt.ref(DebtId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7e04"));

/** Carla owes PHP 1,000.00. The user owes Carla QAR 50.00 and Dan PHP 200.00. One debt is settled. */
const givenDebts = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...givenContact(dan, new ContactCreated({ ...createdContact, name: "Dan" })),
  ...givenContact(carla, new ContactCreated(createdContact)),
  Story.given(
    thirdDebt,
    new DebtStarted({
      ...startedDebt,
      debtId: thirdDebt.id,
      contactId: dan.id,
      direction: "owedByUser",
      amount: 20_000,
      date: "2026-01-02",
    }),
  ),
  Story.given(firstDebt, new DebtStarted(startedDebt)),
  Story.given(
    otherDebt,
    new DebtStarted({
      ...startedDebt,
      ...qar,
      debtId: otherDebt.id,
      direction: "owedByUser",
      amount: 5_000,
      date: "2026-01-05",
    }),
  ),
  Story.given(
    settledDebt,
    new DebtStarted({ ...startedDebt, debtId: settledDebt.id, date: "2026-01-01" }),
  ),
  Story.given(
    settledDebt,
    new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date: "2026-01-02" }),
  ),
  as(ana),
] as const;

it.effect("debts are listed by contact, and each contact's by date", () =>
  story(
    ...givenDebts,
    Story.query(DebtList, {}, (debts) => {
      expect(debts.map(({ debtId }) => debtId)).toEqual([otherDebt.id, firstDebt.id, thirdDebt.id]);
    }),
    Story.query(DebtList, { contact: "carla", includeSettled: true }, (debts) => {
      expect(debts.map(({ debtId }) => debtId)).toEqual([
        settledDebt.id,
        otherDebt.id,
        firstDebt.id,
      ]);
    }),
    Story.query(DebtList, { contact: "car" }),
    Story.rejected(
      new ContactNotFound({ contact: "car", similar: [{ contactId: carla.id, name: "Carla" }] }),
    ),
  ),
);

it.effect("a contact shows what is still owed each way, in each currency", () =>
  story(
    ...givenDebts,
    Story.query(ContactList, {}, [
      {
        contactId: carla.id,
        name: "Carla",
        totals: [
          { ...php, owedByUser: 0, owedToUser: 100_000 },
          { ...qar, owedByUser: 5_000, owedToUser: 0 },
        ],
      },
      {
        contactId: dan.id,
        name: "Dan",
        totals: [{ ...php, owedByUser: 20_000, owedToUser: 0 }],
      },
    ]),
  ),
);

it.effect("the overview shows debts beside the user's money, which they don't change", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenDebts,
    Story.query(Overview, {}, (overview) => {
      expect(overview.totals).toEqual([{ ...php, balance: 150_050, unallocated: 150_050 }]);
      expect(overview.debts).toHaveLength(3);
      expect(overview.debts[1]).toEqual(listedDebt);
      expect(overview.debtTotals).toEqual([
        { ...php, owedByUser: 20_000, owedToUser: 100_000 },
        { ...qar, owedByUser: 5_000, owedToUser: 0 },
      ]);
    }),
    as(ben),
    Story.query(Overview, {}, { debts: [], debtTotals: [] }),
  ),
);

it.effect("the log shows contacts, and both entries of a debt that went through an account", () => {
  const inSavings = EntryId.make(`${savings.id}:2`);
  const inDebt = (place: number) => EntryId.make(`${firstDebt.id}:${place}`);
  const day = (number: number) => Story.clock(`2026-01-0${number}T08:00:00Z`);
  const recordedOn = (number: number) => `2026-01-0${number}T08:00:00.000Z`;
  const date = "2026-01-02";
  const contact = { contactId: carla.id, name: "Carla Cruz" };
  const debt = { debtId: firstDebt.id, direction: "owedToUser", ...php };
  const of = { ...by, contact, debt };
  return story(
    day(1),
    ...given(savings, new AccountOpened(opened)),
    day(2),
    ...givenContact(carla, new ContactCreated(createdContact)),
    day(3),
    Story.given(
      firstDebt,
      new DebtStarted({
        ...startedDebt,
        date,
        otherSide: { accountId: savings.id, entryId: inSavings, amount: 100_000 },
      }),
    ),
    day(4),
    Story.given(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 100_000,
        balanceAfter: 50_050,
        debt: { debtId: firstDebt.id, entryId: inDebt(1), amount: 100_000 },
        date,
      }),
    ),
    day(5),
    Story.given(
      firstDebt,
      new DebtPaid({
        ...by,
        debtId: firstDebt.id,
        ownerId: ana,
        amount: 30_000,
        outstandingAfter: 70_000,
        date,
      }),
    ),
    day(6),
    Story.given(
      firstDebt,
      new DebtEntryReversed({
        ...by,
        ownerId: ana,
        reverses: inDebt(2),
        change: 30_000,
        outstandingAfter: 100_000,
        date,
      }),
    ),
    day(7),
    Story.given(firstDebt, new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date })),
    day(8),
    Story.given(carla, new ContactRenamed({ ...by, ownerId: ana, name: "Carla Cruz" })),
    as(ana),
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries.slice(0, -1)).toEqual([
        {
          ...by,
          kind: "contactRenamed",
          contact,
          name: { before: "Carla", after: "Carla Cruz" },
          recordedAt: recordedOn(8),
        },
        {
          ...of,
          kind: "debtWrittenOff",
          entryId: inDebt(4),
          amount: 100_000,
          date,
          recordedAt: recordedOn(7),
        },
        {
          ...of,
          kind: "debtEntryReversed",
          entryId: inDebt(3),
          amount: 30_000,
          reverses: inDebt(2),
          date,
          recordedAt: recordedOn(6),
        },
        {
          ...of,
          kind: "debtPaid",
          entryId: inDebt(2),
          amount: 30_000,
          date,
          recordedAt: recordedOn(5),
        },
        {
          ...of,
          debt: { ...debt, entryId: inDebt(1), amount: 100_000 },
          kind: "moneyOut",
          entryId: inSavings,
          account: { accountId: savings.id, name: "BPI Savings", ...php },
          amount: 100_000,
          date,
          recordedAt: recordedOn(4),
        },
        {
          ...of,
          kind: "debtStarted",
          entryId: inDebt(1),
          amount: 100_000,
          otherSide: {
            accountId: savings.id,
            entryId: inSavings,
            amount: 100_000,
            name: "BPI Savings",
            ...php,
          },
          date,
          recordedAt: recordedOn(3),
        },
        { ...by, kind: "contactCreated", contact, recordedAt: recordedOn(2) },
      ]);
    }),
    as(ben),
    Story.query(ActivityLog, {}, ({ entries }) => {
      expect(entries).toEqual([]);
    }),
  );
});
