import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountIsClosed } from "../src/Account/AccountIsClosed.rejection.ts";
import { AccountNotFound } from "../src/Account/AccountNotFound.rejection.ts";
import { AccountClosed } from "../src/Account/CloseAccount.command.ts";
import { UnallocatedFundsExceeded } from "../src/Account/EarmarkMoney.command.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyInRecorded } from "../src/Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../src/Account/RecordMoneyOut.command.ts";
import { BucketIsClosed } from "../src/Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import { BucketClosed } from "../src/Bucket/CloseBucket.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { DateBeforeDebt } from "../src/Debt/DateBeforeDebt.rejection.ts";
import { DebtDetails } from "../src/Debt/DebtDetails.query.ts";
import { DebtIsSettled } from "../src/Debt/DebtIsSettled.rejection.ts";
import { DebtPaid, OutstandingExceeded } from "../src/Debt/PayDebt.command.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DebtWrittenOff } from "../src/Debt/WriteOffDebt.command.ts";
import { DebtCurrencyDiffers } from "../src/Distribution/DebtCurrencyDiffers.rejection.ts";
import { DebtIsOwedToUser } from "../src/Distribution/DebtIsOwedToUser.rejection.ts";
import { DistributeMoney, MoneyDistributed } from "../src/Distribution/DistributeMoney.command.ts";
import { LineAmountInvalid } from "../src/Distribution/LineAmountInvalid.rejection.ts";
import { LineRepeated } from "../src/Distribution/LineRepeated.rejection.ts";
import { LinesExceedAmount } from "../src/Distribution/LinesExceedAmount.rejection.ts";
import { NotAmountOrPercent } from "../src/Distribution/NotAmountOrPercent.rejection.ts";
import { NothingToDistribute } from "../src/Distribution/NothingToDistribute.rejection.ts";
import { PercentagesTooHigh } from "../src/Distribution/PercentagesTooHigh.rejection.ts";
import { PercentInvalid } from "../src/Distribution/PercentInvalid.rejection.ts";
import { PlanCurrencyDiffers } from "../src/Distribution/PlanCurrencyDiffers.rejection.ts";
import { PlanLinesDiffer } from "../src/Distribution/PlanLinesDiffer.rejection.ts";
import { DistributionPlanClosed } from "../src/DistributionPlan/CloseDistributionPlan.command.ts";
import { DistributionPlanCreated } from "../src/DistributionPlan/CreateDistributionPlan.command.ts";
import { DistributionPlanIsClosed } from "../src/DistributionPlan/DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanNotFound } from "../src/DistributionPlan/DistributionPlanNotFound.rejection.ts";
import { GoalAbandoned } from "../src/Goal/AbandonGoal.command.ts";
import { GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalIsAbandoned } from "../src/Goal/GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "../src/Goal/GoalIsAchieved.rejection.ts";
import { NotOnePurpose } from "../src/NotOnePurpose.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  cash,
  createdPlan,
  givenPlan,
  givenTithesInSavings,
  openedDollars,
  payday,
  trip,
  carla,
  createdContact,
  created,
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

/** Savings holds PHP 1,500.50, and Ana owes Carla PHP 1,000.00. */
const givenAll = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...given(savings, new AccountOpened(opened)),
  ...givenBucket(tithes, new BucketCreated(created)),
  ...givenGoal(house, new GoalCreated(createdGoal)),
  ...givenContact(carla, new ContactCreated(createdContact)),
  Story.given(firstDebt, new DebtStarted({ ...startedDebt, direction: "owedByUser" })),
] as const;
const anaAsks = [as(ana), throughAgent, noTimeZone] as const;

it.effect("a salary is recorded and split across a bucket, a goal and a debt at once", () =>
  story(
    ...givenAll,
    ...anaAsks,
    Story.when(
      new DistributeMoney({
        accountId: savings.id,
        amount: 500_000,
        recordMoneyIn: true,
        earmarks: [
          { bucketId: tithes.id, percent: 10 },
          { goalId: house.id, amount: 100_000 },
        ],
        debts: [{ debtId: firstDebt.id, amount: 20_000 }],
        date,
        note: "January salary",
      }),
    ),
    Story.then(
      savings,
      new MoneyInRecorded({
        ...by,
        amount: 500_000,
        balanceAfter: 650_050,
        date,
        note: "January salary",
      }),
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
        note: "January salary",
      }),
    ),
    Story.then(
      firstDebt,
      new DebtPaid({
        ...by,
        debtId: firstDebt.id,
        ownerId: ana,
        amount: 20_000,
        outstandingAfter: 80_000,
        otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 20_000 },
        date,
        note: "January salary",
      }),
    ),
    Story.then(tithes, usedIn(savings)),
    Story.then(house, goalUsedIn(savings)),
    Story.query(AccountDetails, { account: savings.id }, (account) => {
      expect(account).toMatchObject({ balance: 630_050, unallocated: 480_050 });
      expect(account.earmarks).toMatchObject([
        { name: "House", amount: 100_000 },
        { name: "Tithes", amount: 50_000 },
      ]);
    }),
    Story.query(DebtDetails, { debtId: firstDebt.id }, (debt) => {
      expect(debt).toMatchObject({ outstanding: 80_000 });
    }),
  ),
);

const fromSavings = {
  accountId: savings.id,
  amount: 100_000,
  recordMoneyIn: false,
  earmarks: [{ bucketId: tithes.id, percent: 10 }],
  debts: [],
  date,
};

/** What the account records for that. */
const distributed = {
  ...by,
  amount: 100_000,
  earmarks: [{ bucketId: tithes.id, percent: 10, amount: 10_000, heldAfter: 10_000 }],
  debts: [],
  balanceAfter: 150_050,
  earmarkedAfter: 10_000,
  date,
};

it.effect("money that the account already holds is split without recording money in", () =>
  story(
    ...givenAll,
    ...anaAsks,
    Story.when(new DistributeMoney(fromSavings)),
    Story.then(savings, new MoneyDistributed(distributed)),
    Story.then(tithes, usedIn(savings)),
    Story.replied({
      command: "DistributeMoney",
      input: {
        amount: 100_000,
        recordMoneyIn: "false",
        lines: `${tithes.id}=10%`,
        date,
      },
      distributed: {
        earmarks: distributed.earmarks,
        debts: [],
        remainder: 90_000,
      },
    }),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({
        entryId: inSavings(2),
        kind: "distribution",
        amount: 100_000,
        distribution: {
          earmarks: [{ bucketId: tithes.id, percent: 10, change: 10_000 }],
          debts: [],
        },
      });
    }),
  ),
);

it.effect("percentages are of the full amount and rounded down", () =>
  story(
    ...givenAll,
    ...anaAsks,
    Story.when(
      new DistributeMoney({
        ...fromSavings,
        amount: 99_999,
        earmarks: [
          { bucketId: tithes.id, percent: 33.33 },
          { goalId: house.id, percent: 66.67 },
        ],
      }),
    ),
    Story.then(
      savings,
      new MoneyDistributed({
        ...distributed,
        amount: 99_999,
        earmarks: [
          { bucketId: tithes.id, percent: 33.33, amount: 33_329, heldAfter: 33_329 },
          { goalId: house.id, percent: 66.67, amount: 66_669, heldAfter: 66_669 },
        ],
        earmarkedAfter: 99_998,
      }),
    ),
    Story.then(tithes, usedIn(savings)),
    Story.then(house, goalUsedIn(savings)),
  ),
);

it.effect("a percentage of a very large amount stays exact", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...given(savings, new AccountOpened({ ...opened, openingBalance: 9_007_199_254_740_991 })),
    ...givenBucket(tithes, new BucketCreated(created)),
    ...anaAsks,
    Story.when(
      new DistributeMoney({
        ...fromSavings,
        amount: 9_007_199_254_740_991,
        earmarks: [{ bucketId: tithes.id, percent: 99.99 }],
      }),
    ),
    Story.then(
      savings,
      new MoneyDistributed({
        ...distributed,
        amount: 9_007_199_254_740_991,
        earmarks: [
          {
            bucketId: tithes.id,
            percent: 99.99,
            amount: 9_006_298_534_815_516,
            heldAfter: 9_006_298_534_815_516,
          },
        ],
        balanceAfter: 9_007_199_254_740_991,
        earmarkedAfter: 9_006_298_534_815_516,
      }),
    ),
    Story.then(tithes, usedIn(savings)),
  ),
);

it.effect("a distribution adds to what a bucket already holds", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...given(savings, new AccountOpened(opened)),
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new DistributeMoney({ ...fromSavings, recordMoneyIn: true })),
    Story.then(
      savings,
      new MoneyInRecorded({ ...by, amount: 100_000, balanceAfter: 250_050, date }),
      new MoneyDistributed({
        ...distributed,
        earmarks: [{ bucketId: tithes.id, percent: 10, amount: 10_000, heldAfter: 150_000 }],
        balanceAfter: 250_050,
        earmarkedAfter: 150_000,
      }),
    ),
  ),
);

const refuses = (
  what: string,
  change: Partial<ConstructorParameters<typeof DistributeMoney>[0]>,
  rejection: InstanceType<(typeof DistributeMoney.rejects)[number]>,
) =>
  it.effect(what, () =>
    story(
      ...givenAll,
      ...given(cash, new AccountOpened({ ...openedDollars })),
      ...anaAsks,
      Story.when(new DistributeMoney({ ...fromSavings, ...change })),
      Story.rejected(rejection),
    ),
  );

refuses("a distribution needs a line", { earmarks: [] }, new NothingToDistribute());
refuses("a line that comes to nothing isn't enough", { amount: 5 }, new NothingToDistribute());
refuses(
  "lines can't add up to more than the amount",
  {
    earmarks: [
      { bucketId: tithes.id, percent: 10 },
      { goalId: house.id, amount: 90_001 },
    ],
  },
  new LinesExceedAmount({ amount: 100_000, total: 100_001 }),
);
refuses(
  "lines can't take more than the unallocated funds",
  { amount: 200_000, earmarks: [{ bucketId: tithes.id, percent: 100 }] },
  new UnallocatedFundsExceeded({ unallocated: 150_050, amount: 200_000 }),
);
refuses(
  "percentages can't pass 100 together",
  {
    earmarks: [
      { bucketId: tithes.id, percent: 50.5 },
      { goalId: house.id, percent: 50 },
    ],
  },
  new PercentagesTooHigh({ percent: 100.5 }),
);
refuses(
  "a percent has two decimals at most",
  { earmarks: [{ bucketId: tithes.id, percent: 33.333 }] },
  new PercentInvalid({ percent: 33.333 }),
);
refuses(
  "a percent can't be absurdly large",
  { earmarks: [{ bucketId: tithes.id, percent: 1e307 }] },
  new PercentInvalid({ percent: 1e307 }),
);
refuses(
  "a percent is above zero",
  { earmarks: [{ bucketId: tithes.id, percent: 0 }] },
  new PercentInvalid({ percent: 0 }),
);
refuses(
  "a line can't have both an amount and a percent",
  { earmarks: [{ bucketId: tithes.id, amount: 100, percent: 10 }] },
  new NotAmountOrPercent(),
);
refuses(
  "a line needs an amount or a percent",
  { earmarks: [{ bucketId: tithes.id }] },
  new NotAmountOrPercent(),
);
refuses(
  "a line's amount is more than zero",
  { earmarks: [{ bucketId: tithes.id, amount: -100 }] },
  new LineAmountInvalid({ amount: -100 }),
);
refuses(
  "a line can't name both a bucket and a goal",
  { earmarks: [{ bucketId: tithes.id, goalId: house.id, amount: 100 }] },
  new NotOnePurpose(),
);
refuses(
  "two lines can't name the same bucket",
  {
    earmarks: [
      { bucketId: tithes.id, amount: 100 },
      { bucketId: tithes.id, percent: 10 },
    ],
  },
  new LineRepeated({ id: tithes.id }),
);
refuses(
  "two lines can't name the same debt",
  {
    debts: [
      { debtId: firstDebt.id, amount: 100 },
      { debtId: firstDebt.id, amount: 200 },
    ],
  },
  new LineRepeated({ id: firstDebt.id }),
);
refuses(
  "a line given just for this once can't pay more than is outstanding",
  { amount: 150_000, earmarks: [], debts: [{ debtId: firstDebt.id, amount: 100_001 }] },
  new OutstandingExceeded({ outstanding: 100_000, amount: 100_001 }),
);
refuses(
  "a debt in another currency can't be a line",
  {
    accountId: cash.id,
    amount: 1_000,
    earmarks: [],
    debts: [{ debtId: firstDebt.id, amount: 100 }],
  },
  new DebtCurrencyDiffers({
    debtId: firstDebt.id,
    debtCurrency: startedDebt.currency,
    currency: openedDollars.currency,
  }),
);
refuses(
  "a distribution can't be dated before a debt it pays on",
  { date: "2026-01-05", debts: [{ debtId: firstDebt.id, amount: 100 }] },
  new DateBeforeDebt({ date: "2026-01-05", started: "2026-01-10" }),
);
refuses(
  "a bucket that doesn't exist can't be a line",
  { earmarks: [{ bucketId: trip.id, amount: 100 }] },
  new BucketNotFound({ bucket: trip.id, similar: [] }),
);
refuses(
  "money can't arrive in the future",
  { recordMoneyIn: true, date: "2026-02-01" },
  new DateInFuture({ date: "2026-02-01", latest: "2026-01-20" }),
);

it.effect("a debt that the contact owes can't be a line", () =>
  story(
    Story.clock("2026-01-20T08:00:00Z"),
    ...given(savings, new AccountOpened(opened)),
    Story.given(firstDebt, new DebtStarted(startedDebt)),
    ...anaAsks,
    Story.when(
      new DistributeMoney({
        ...fromSavings,
        earmarks: [],
        debts: [{ debtId: firstDebt.id, amount: 100 }],
      }),
    ),
    Story.rejected(new DebtIsOwedToUser({ debtId: firstDebt.id })),
  ),
);

it.effect("nobody can distribute money in another user's account", () =>
  story(
    ...givenAll,
    as(ben),
    throughAgent,
    noTimeZone,
    Story.when(new DistributeMoney(fromSavings)),
    Story.rejected(new AccountNotFound({ account: savings.id, similar: [] })),
  ),
);

it.effect("sending a distribution again records nothing new", () =>
  story(
    ...givenAll,
    ...anaAsks,
    Story.when(new DistributeMoney({ ...fromSavings, recordMoneyIn: true }), {
      commandId: "salary",
    }),
    Story.then(
      savings,
      new MoneyInRecorded({ ...by, amount: 100_000, balanceAfter: 250_050, date }),
      new MoneyDistributed({ ...distributed, balanceAfter: 250_050 }),
    ),
    Story.then(tithes, usedIn(savings)),
    Story.when(new DistributeMoney({ ...fromSavings, recordMoneyIn: true }), {
      commandId: "salary",
    }),
    Story.query(AccountDetails, { account: savings.id }, (account) => {
      expect(account).toMatchObject({ balance: 250_050, unallocated: 240_050 });
    }),
  ),
);

const withPlan = { ...fromSavings, planId: payday.id };
const planned = {
  ...withPlan,
  amount: 500_000,
  recordMoneyIn: true,
  earmarks: createdPlan.earmarks,
  debts: createdPlan.debts,
};
const arrived = new MoneyInRecorded({ ...by, amount: 500_000, balanceAfter: 650_050, date });
const plannedEarmarks = [
  { bucketId: tithes.id, percent: 10, amount: 50_000, heldAfter: 50_000 },
  { goalId: house.id, amount: 100_000, heldAfter: 100_000 },
];

it.effect("only the plan knows its lines, and a distribution with others gets them", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    ...anaAsks,
    Story.when(new DistributeMoney({ ...withPlan, earmarks: [], debts: [] })),
    Story.rejected(
      new PlanLinesDiffer({ earmarks: createdPlan.earmarks, debts: createdPlan.debts }),
    ),
  ),
);

it.effect("a plan pays only what is still outstanding on a debt", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    Story.given(
      firstDebt,
      new DebtPaid({
        ...by,
        debtId: firstDebt.id,
        ownerId: ana,
        amount: 95_000,
        outstandingAfter: 5_000,
        date,
      }),
    ),
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.then(
      savings,
      arrived,
      new MoneyDistributed({
        ...by,
        amount: 500_000,
        planId: payday.id,
        earmarks: plannedEarmarks,
        debts: [{ debtId: firstDebt.id, amount: 5_000, asked: 20_000, entryId: inDebt(3) }],
        balanceAfter: 645_050,
        earmarkedAfter: 150_000,
        date,
      }),
    ),
    Story.then(
      firstDebt,
      new DebtPaid({
        ...by,
        debtId: firstDebt.id,
        ownerId: ana,
        amount: 5_000,
        outstandingAfter: 0,
        otherSide: { accountId: savings.id, entryId: inSavings(3), amount: 5_000 },
        date,
      }),
    ),
    Story.then(tithes, usedIn(savings)),
    Story.then(house, goalUsedIn(savings)),
    Story.replied({
      command: "DistributeMoney",
      input: { amount: 500_000, recordMoneyIn: "true", planId: payday.id, date },
      distributed: {
        earmarks: plannedEarmarks,
        debts: [{ debtId: firstDebt.id, amount: 5_000, asked: 20_000, entryId: inDebt(3) }],
        remainder: 345_000,
      },
    }),
  ),
);

it.effect("a plan skips a debt that is settled, and says so", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    Story.given(firstDebt, new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date })),
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.then(
      savings,
      arrived,
      new MoneyDistributed({
        ...by,
        amount: 500_000,
        planId: payday.id,
        earmarks: plannedEarmarks,
        debts: [{ debtId: firstDebt.id, amount: 0, asked: 20_000 }],
        balanceAfter: 650_050,
        earmarkedAfter: 150_000,
        date,
      }),
    ),
    Story.then(tithes, usedIn(savings)),
    Story.then(house, goalUsedIn(savings)),
  ),
);

it.effect("a plan that names a closed bucket is refused as a whole", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    Story.given(tithes, new BucketClosed({ ...by, ownerId: ana })),
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.rejected(new BucketIsClosed({ bucketId: tithes.id })),
  ),
);

it.effect("a plan that names an achieved goal is refused as a whole", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    Story.given(house, new GoalAchieved({ ...by, ownerId: ana })),
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.rejected(new GoalIsAchieved({ goalId: house.id })),
  ),
);

it.effect("a plan whose lines pass the amount is refused", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    ...anaAsks,
    Story.when(new DistributeMoney({ ...planned, amount: 130_000 })),
    Story.rejected(new LinesExceedAmount({ amount: 130_000, total: 133_000 })),
  ),
);

it.effect("a plan applies only to money in its own currency", () =>
  story(
    ...givenAll,
    ...given(cash, new AccountOpened(openedDollars)),
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    ...anaAsks,
    Story.when(new DistributeMoney({ ...planned, accountId: cash.id })),
    Story.rejected(
      new PlanCurrencyDiffers({
        planCurrency: createdPlan.currency,
        accountCurrency: openedDollars.currency,
      }),
    ),
  ),
);

it.effect("a closed plan can't be used", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    Story.given(payday, new DistributionPlanClosed({ ...by, ownerId: ana })),
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.rejected(new DistributionPlanIsClosed({ planId: payday.id })),
  ),
);

it.effect("a plan that doesn't exist can't be used", () =>
  story(
    ...givenAll,
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.rejected(new DistributionPlanNotFound({ planId: payday.id })),
  ),
);

it.effect("a plan that names an abandoned goal is refused as a whole", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
    Story.given(house, new GoalAbandoned({ ...by, ownerId: ana })),
    ...anaAsks,
    Story.when(new DistributeMoney(planned)),
    Story.rejected(new GoalIsAbandoned({ goalId: house.id })),
  ),
);

it.effect("a plan that is left with nothing to do is refused", () =>
  story(
    ...givenAll,
    ...givenPlan(payday, new DistributionPlanCreated({ ...createdPlan, earmarks: [] })),
    Story.given(firstDebt, new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date })),
    ...anaAsks,
    Story.when(new DistributeMoney({ ...planned, earmarks: [] })),
    Story.rejected(new NothingToDistribute()),
  ),
);

it.effect("without a plan, a settled debt is refused even when its line comes to nothing", () =>
  story(
    ...givenAll,
    Story.given(firstDebt, new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date })),
    ...anaAsks,
    Story.when(
      new DistributeMoney({
        ...fromSavings,
        amount: 50,
        debts: [{ debtId: firstDebt.id, percent: 1 }],
      }),
    ),
    Story.rejected(new DebtIsSettled({ debtId: firstDebt.id })),
  ),
);

it.effect("nothing is distributed on a closed account", () =>
  story(
    ...givenAll,
    Story.given(savings, new AccountClosed(by)),
    ...anaAsks,
    Story.when(new DistributeMoney(fromSavings)),
    Story.rejected(new AccountIsClosed({ accountId: savings.id })),
  ),
);

it.effect("a salary first makes up for what an over-earmarked account lacks", () =>
  story(
    ...givenAll,
    Story.given(
      savings,
      new MoneyEarmarked({
        ...by,
        bucketId: tithes.id,
        amount: 150_000,
        heldAfter: 150_000,
        earmarkedAfter: 150_000,
        date,
      }),
      new MoneyOutRecorded({ ...by, amount: 50_050, balanceAfter: 100_000, date }),
    ),
    ...anaAsks,
    Story.when(
      new DistributeMoney({
        ...fromSavings,
        recordMoneyIn: true,
        earmarks: [{ goalId: house.id, amount: 50_001 }],
      }),
    ),
    Story.rejected(new UnallocatedFundsExceeded({ unallocated: 50_000, amount: 50_001 })),
  ),
);
