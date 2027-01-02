import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountIsClosed } from "../src/Account/AccountIsClosed.rejection.ts";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryIsDistribution } from "../src/Account/EntryIsDistribution.rejection.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import {
  EntryAlreadyReversed,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "../src/Account/ReverseEntry.command.ts";
import { ReverseTransfer } from "../src/Account/ReverseTransfer.command.ts";
import { BucketClosedInAccount } from "../src/Bucket/BucketClosedInAccount.event.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { DebtDetails } from "../src/Debt/DebtDetails.query.ts";
import { DebtPaid } from "../src/Debt/PayDebt.command.ts";
import {
  AccountEntryDiffers,
  DebtEntryReversed,
  ReverseDebtEntry,
} from "../src/Debt/ReverseDebtEntry.command.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DebtWrittenOff } from "../src/Debt/WriteOffDebt.command.ts";
import { MoneyDistributed } from "../src/Distribution/DistributeMoney.command.ts";
import {
  DistributionDebtsDiffer,
  DistributionReversed,
  EntryNotDistribution,
  ReverseDistribution,
} from "../src/Distribution/ReverseDistribution.command.ts";
import { GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalAbandonedInAccount } from "../src/Goal/GoalAbandonedInAccount.event.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import {
  agent,
  ana,
  as,
  ben,
  carla,
  created,
  createdContact,
  createdGoal,
  firstDebt,
  given,
  givenBucket,
  givenContact,
  givenGoal,
  goalUsedIn,
  handlers,
  house,
  noTimeZone,
  opened,
  savings,
  startedDebt,
  throughAgent,
  tithes,
  usedIn,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const date = "2026-01-15";
const by = { userId: ana, agentId: agent };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inDebt = (place: number) => EntryId.make(`${firstDebt.id}:${place}`);

/** A salary of PHP 5,000.00: 500.00 for tithes, 1,000.00 for the house, 200.00 to Carla. */
const givenDistribution = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...givenBucket(tithes, new BucketCreated(created)),
  ...givenGoal(house, new GoalCreated(createdGoal)),
  ...givenContact(carla, new ContactCreated(createdContact)),
  Story.given(firstDebt, new DebtStarted({ ...startedDebt, direction: "owedByUser" })),
  Story.given(
    savings,
    new MoneyInRecorded({ ...by, amount: 500_000, balanceAfter: 650_050, date }),
    new MoneyDistributed({
      ...by,
      amount: 500_000,
      earmarks: [
        { bucketId: tithes.id, percent: 10, amount: 50_000, heldAfter: 50_000 },
        { goalId: house.id, amount: 100_000, heldAfter: 100_000 },
      ],
      debts: [{ debtId: firstDebt.id, amount: 20_000, entryId: inDebt(2) }],
      balanceAfter: 630_050,
      earmarkedAfter: 150_000,
      date,
    }),
  ),
  Story.given(
    firstDebt,
    new DebtPaid({
      ...by,
      debtId: firstDebt.id,
      ownerId: ana,
      amount: 20_000,
      outstandingAfter: 80_000,
      otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 20_000 },
      date,
    }),
  ),
  Story.given(tithes, usedIn(savings)),
  Story.given(house, goalUsedIn(savings)),
] as const;
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

const reverse = { entryId: inSavings(3), debtIds: [firstDebt.id] };
const reversed = {
  ...by,
  reverses: inSavings(3),
  change: 20_000,
  balanceAfter: 650_050,
  earmarks: [
    { bucketId: tithes.id, change: -50_000, heldAfter: 0, notTakenBack: 0 },
    { goalId: house.id, change: -100_000, heldAfter: 0, notTakenBack: 0 },
  ],
  earmarkedAfter: 0,
  debts: [{ debtId: firstDebt.id, entryId: inDebt(3), amount: 20_000 }],
  date,
};
const debtReversed = {
  ...by,
  ownerId: ana,
  reverses: inDebt(2),
  change: 20_000,
  outstandingAfter: 100_000,
  otherSide: { accountId: savings.id, entryId: inSavings(4), amount: 20_000 },
  date,
};

it.effect("reversing a distribution reverses all its lines, and the salary stays", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(new ReverseDistribution({ ...reverse, note: "Wrong amount" })),
    Story.then(savings, new DistributionReversed({ ...reversed, note: "Wrong amount" })),
    Story.then(firstDebt, new DebtEntryReversed({ ...debtReversed, note: "Wrong amount" })),
    Story.replied({
      command: "ReverseDistribution",
      input: { entryId: inSavings(3), note: "Wrong amount" },
      earmarks: reversed.earmarks,
    }),
    Story.query(AccountDetails, { account: savings.id }, (account) => {
      expect(account).toMatchObject({ balance: 650_050, unallocated: 650_050, earmarks: [] });
    }),
    Story.query(DebtDetails, { debtId: firstDebt.id }, (debt) => {
      expect(debt).toMatchObject({ outstanding: 100_000 });
    }),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        kind: "reversal",
        amount: 20_000,
        reverses: inSavings(3),
        distribution: {
          earmarks: [
            { bucketId: tithes.id, change: -50_000 },
            { goalId: house.id, change: -100_000 },
          ],
        },
      });
    }),
  ),
);

it.effect("the salary of a reversed distribution can be reversed by itself", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(2) })),
    Story.then(
      savings,
      new EntryReversed({
        ...by,
        reverses: inSavings(2),
        change: -500_000,
        balanceAfter: 130_050,
        date,
      }),
    ),
  ),
);

it.effect("only what a bucket still holds is taken back", () =>
  story(
    ...givenDistribution,
    Story.given(
      savings,
      new EarmarkReleased({
        ...by,
        bucketId: tithes.id,
        amount: 30_000,
        heldAfter: 20_000,
        earmarkedAfter: 120_000,
        date,
      }),
    ),
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.then(
      savings,
      new DistributionReversed({
        ...reversed,
        earmarks: [
          { bucketId: tithes.id, change: -20_000, heldAfter: 0, notTakenBack: 30_000 },
          { goalId: house.id, change: -100_000, heldAfter: 0, notTakenBack: 0 },
        ],
      }),
    ),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...debtReversed,
        otherSide: { ...debtReversed.otherSide, entryId: inSavings(5) },
      }),
    ),
  ),
);

it.effect("nothing is taken back from a bucket that was closed since", () =>
  story(
    ...givenDistribution,
    Story.given(
      savings,
      new EarmarkReleased({
        ...by,
        bucketId: tithes.id,
        amount: 50_000,
        heldAfter: 0,
        earmarkedAfter: 100_000,
        date,
      }),
      new BucketClosedInAccount({ bucketId: tithes.id }),
    ),
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.then(
      savings,
      new DistributionReversed({
        ...reversed,
        earmarks: [
          { bucketId: tithes.id, change: 0, heldAfter: 0, notTakenBack: 50_000 },
          { goalId: house.id, change: -100_000, heldAfter: 0, notTakenBack: 0 },
        ],
      }),
    ),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...debtReversed,
        otherSide: { ...debtReversed.otherSide, entryId: inSavings(6) },
      }),
    ),
  ),
);

it.effect("a distribution is reversed only together with its payments", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(new ReverseDistribution({ ...reverse, debtIds: [] })),
    Story.rejected(new DistributionDebtsDiffer({ debtIds: [firstDebt.id] })),
  ),
);

it.effect("one payment of a distribution can't be reversed by itself", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2) })),
    Story.rejected(new AccountEntryDiffers({ entryId: inDebt(2), accountEntryId: inSavings(3) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(2), accountEntryId: inSavings(3) })),
    Story.rejected(new EntryIsDistribution({ entryId: inSavings(3) })),
  ),
);

it.effect("a distribution can't be reversed as another entry", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(new ReverseEntry({ entryId: inSavings(3) })),
    Story.rejected(new EntryIsDistribution({ entryId: inSavings(3) })),
  ),
);

const givenReversed = [
  ...givenDistribution,
  Story.given(savings, new DistributionReversed(reversed)),
  Story.given(firstDebt, new DebtEntryReversed(debtReversed)),
] as const;

it.effect("a distribution is reversed once", () =>
  story(
    ...givenReversed,
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.rejected(new EntryAlreadyReversed({ entryId: inSavings(3), reversedBy: inSavings(4) })),
  ),
);

it.effect("the reversal of a distribution is final", () =>
  story(
    ...givenReversed,
    ...anaAsks,
    Story.when(new ReverseDistribution({ entryId: inSavings(4), debtIds: [firstDebt.id] })),
    Story.rejected(new EntryNotDistribution({ entryId: inSavings(4) })),
    Story.when(new ReverseEntry({ entryId: inSavings(4) })),
    Story.rejected(new EntryIsDistribution({ entryId: inSavings(4) })),
    Story.when(new ReverseDebtEntry({ entryId: inDebt(3), accountEntryId: inSavings(4) })),
    Story.rejected(new EntryIsDistribution({ entryId: inSavings(4) })),
  ),
);

it.effect("another entry isn't reversed as a distribution", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(new ReverseDistribution({ entryId: inSavings(2), debtIds: [] })),
    Story.rejected(new EntryNotDistribution({ entryId: inSavings(2) })),
  ),
);

it.effect("nobody finds another user's distribution", () =>
  story(
    ...givenDistribution,
    as(ben),
    throughAgent,
    Story.when(new ReverseDistribution(reverse)),
    Story.rejected(new EntryNotFound({ entryId: inSavings(3) })),
  ),
);

it.effect("a distribution on a closed account can't be reversed", () =>
  story(
    ...givenDistribution,
    Story.given(savings, new AccountClosed(by)),
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.rejected(new AccountIsClosed({ accountId: savings.id })),
  ),
);

it.effect("what was spent from a goal stays spent, also once it is achieved", () =>
  story(
    ...givenDistribution,
    Story.given(
      savings,
      new MoneyOutRecorded({
        ...by,
        amount: 60_000,
        balanceAfter: 570_050,
        earmark: { goalId: house.id, change: -60_000, heldAfter: 40_000, earmarkedAfter: 90_000 },
        date,
      }),
    ),
    Story.given(house, new GoalAchieved({ ...by, ownerId: ana })),
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.then(
      savings,
      new DistributionReversed({
        ...reversed,
        balanceAfter: 590_050,
        earmarks: [
          { bucketId: tithes.id, change: -50_000, heldAfter: 0, notTakenBack: 0 },
          { goalId: house.id, change: -40_000, heldAfter: 0, notTakenBack: 60_000 },
        ],
      }),
    ),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...debtReversed,
        otherSide: { ...debtReversed.otherSide, entryId: inSavings(5) },
      }),
    ),
    Story.query(GoalDetails, { goal: house.id }, (goal) => {
      expect(goal).toMatchObject({ state: "achieved", totals: [{ held: 0, spent: 60_000 }] });
    }),
  ),
);

it.effect("nothing is taken back from a goal that was abandoned since", () =>
  story(
    ...givenDistribution,
    Story.given(
      savings,
      new EarmarkReleased({
        ...by,
        goalId: house.id,
        amount: 100_000,
        heldAfter: 0,
        earmarkedAfter: 50_000,
        date,
      }),
      new GoalAbandonedInAccount({ goalId: house.id }),
    ),
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.then(
      savings,
      new DistributionReversed({
        ...reversed,
        earmarks: [
          { bucketId: tithes.id, change: -50_000, heldAfter: 0, notTakenBack: 0 },
          { goalId: house.id, change: 0, heldAfter: 0, notTakenBack: 100_000 },
        ],
      }),
    ),
    Story.then(
      firstDebt,
      new DebtEntryReversed({
        ...debtReversed,
        otherSide: { ...debtReversed.otherSide, entryId: inSavings(6) },
      }),
    ),
  ),
);

it.effect("a debt that was written off since is open again for what was paid", () =>
  story(
    ...givenDistribution,
    Story.given(firstDebt, new DebtWrittenOff({ ...by, ownerId: ana, amount: 80_000, date })),
    ...anaAsks,
    Story.when(new ReverseDistribution(reverse)),
    Story.then(
      savings,
      new DistributionReversed({
        ...reversed,
        debts: [{ debtId: firstDebt.id, entryId: inDebt(4), amount: 20_000 }],
      }),
    ),
    Story.then(firstDebt, new DebtEntryReversed({ ...debtReversed, outstandingAfter: 20_000 })),
  ),
);

it.effect("a distribution can't be reversed as a side of a transfer", () =>
  story(
    ...givenDistribution,
    ...anaAsks,
    Story.when(
      new ReverseTransfer({
        entryId: inSavings(3),
        otherEntryId: EntryId.make("5f1f4f1e-2f2f-4f4f-8f8f-0f0f0f0f0f0f:2"),
      }),
    ),
    Story.rejected(new EntryIsDistribution({ entryId: inSavings(3) })),
  ),
);
