import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { EntryId } from "../src/Account/Entry.id.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { ActivityLog } from "../src/Activity/ActivityLog.query.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { BucketIsClosed } from "../src/Bucket/BucketIsClosed.rejection.ts";
import { BucketClosed } from "../src/Bucket/CloseBucket.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { BucketRenamed, RenameBucket } from "../src/Bucket/RenameBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { Currency } from "../src/Currency.ts";
import { DebtIsSettled } from "../src/Debt/DebtIsSettled.rejection.ts";
import { DebtStarted } from "../src/Debt/StartDebt.command.ts";
import { DebtWrittenOff } from "../src/Debt/WriteOffDebt.command.ts";
import { DebtCurrencyDiffers } from "../src/Distribution/DebtCurrencyDiffers.rejection.ts";
import { MoneyDistributed } from "../src/Distribution/DistributeMoney.command.ts";
import { NothingToDistribute } from "../src/Distribution/NothingToDistribute.rejection.ts";
import {
  ChangeDistributionPlan,
  DistributionPlanChanged,
} from "../src/DistributionPlan/ChangeDistributionPlan.command.ts";
import {
  CloseDistributionPlan,
  DistributionPlanClosed,
} from "../src/DistributionPlan/CloseDistributionPlan.command.ts";
import {
  CreateDistributionPlan,
  DistributionPlanAlreadyExists,
  DistributionPlanCreated,
  InvalidDistributionPlanId,
} from "../src/DistributionPlan/CreateDistributionPlan.command.ts";
import { DistributionPlan } from "../src/DistributionPlan/DistributionPlan.aggregate.ts";
import { DistributionPlanId } from "../src/DistributionPlan/DistributionPlan.id.ts";
import { DistributionPlanIsClosed } from "../src/DistributionPlan/DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanList } from "../src/DistributionPlan/DistributionPlanList.query.ts";
import { DistributionPlanNameClaimed } from "../src/DistributionPlan/DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameFreed } from "../src/DistributionPlan/DistributionPlanNameFreed.event.ts";
import { DistributionPlanNameTaken } from "../src/DistributionPlan/DistributionPlanNameTaken.rejection.ts";
import { DistributionPlanNotFound } from "../src/DistributionPlan/DistributionPlanNotFound.rejection.ts";
import {
  DistributionPlanRenamed,
  RenameDistributionPlan,
} from "../src/DistributionPlan/RenameDistributionPlan.command.ts";
import { GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalIsAchieved } from "../src/Goal/GoalIsAchieved.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import { UnknownCurrency } from "../src/UnknownCurrency.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  carla,
  created,
  createdContact,
  createdGoal,
  createdPlan,
  firstDebt,
  given,
  givenBucket,
  givenContact,
  givenGoal,
  givenPlan,
  handlers,
  house,
  listedPlan,
  opened,
  payday,
  planNameOf,
  savings,
  startedDebt,
  throughAgent,
  tithes,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { userId: ana, agentId: agent };
const otherPlan = DistributionPlan.ref(
  DistributionPlanId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7f02"),
);

const givenThings = [
  Story.clock("2026-01-20T08:00:00Z"),
  ...givenBucket(tithes, new BucketCreated(created)),
  ...givenGoal(house, new GoalCreated(createdGoal)),
  ...givenContact(carla, new ContactCreated(createdContact)),
  Story.given(firstDebt, new DebtStarted({ ...startedDebt, direction: "owedByUser" })),
] as const;
const givenPayday = [
  ...givenThings,
  ...givenPlan(payday, new DistributionPlanCreated(createdPlan)),
] as const;
const anaAsks = [as(ana), throughAgent] as const;

const create = {
  planId: payday.id,
  ownerId: ana,
  name: "Payday",
  currency: "PHP",
  earmarks: createdPlan.earmarks,
  debts: createdPlan.debts,
};
const lines = `${tithes.id}=10% goal:${house.id}=100000 debt:${firstDebt.id}=20000`;

it.effect("a plan is saved with its lines, moves no money, and is in the overview", () =>
  story(
    ...givenThings,
    ...anaAsks,
    Story.when(new CreateDistributionPlan(create)),
    Story.then(payday, new DistributionPlanCreated(createdPlan)),
    Story.then(planNameOf(ana, "Payday"), new DistributionPlanNameClaimed({ planId: payday.id })),
    Story.replied({
      command: "CreateDistributionPlan",
      input: { planId: payday.id, ownerId: ana, name: "Payday", currency: "PHP", lines },
    }),
    Story.query(DistributionPlanList, {}, [listedPlan]),
    Story.query(Overview, {}, (overview) => {
      expect(overview.distributionPlans).toEqual([listedPlan]);
    }),
  ),
);

const refuses = (
  what: string,
  change: Partial<ConstructorParameters<typeof CreateDistributionPlan>[0]>,
  rejection: InstanceType<(typeof CreateDistributionPlan.rejects)[number]>,
) =>
  it.effect(what, () =>
    story(
      ...givenThings,
      ...givenPlan(
        otherPlan,
        new DistributionPlanCreated({ ...createdPlan, planId: otherPlan.id, name: "Bonus" }),
      ),
      ...anaAsks,
      Story.when(new CreateDistributionPlan({ ...create, ...change })),
      Story.rejected(rejection),
    ),
  );

refuses("a plan needs a line", { earmarks: [], debts: [] }, new NothingToDistribute());
refuses("a plan needs a name", { name: " " }, new BlankName());
refuses(
  "two open plans can't have the same name",
  { name: "bonus" },
  new DistributionPlanNameTaken({ planId: otherPlan.id }),
);
refuses(
  "a plan's ID is used once",
  { planId: otherPlan.id },
  new DistributionPlanAlreadyExists({ planId: otherPlan.id }),
);
refuses(
  "a plan's ID is a UUID",
  { planId: DistributionPlanId.make("payday") },
  new InvalidDistributionPlanId({ planId: DistributionPlanId.make("payday") }),
);
refuses("a plan is the user's own", { ownerId: ben }, new NotOwner());
refuses(
  "a plan needs a currency that exists",
  { currency: "XXX" },
  new UnknownCurrency({ currency: "XXX" }),
);
refuses(
  "a plan can't pay a debt in another currency",
  { currency: "QAR" },
  new DebtCurrencyDiffers({
    debtId: firstDebt.id,
    debtCurrency: startedDebt.currency,
    currency: Currency.make("QAR"),
  }),
);

it.effect("a plan can't be saved with a closed bucket or a settled debt", () =>
  story(
    ...givenThings,
    Story.given(
      firstDebt,
      new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date: "2026-01-15" }),
    ),
    ...anaAsks,
    Story.when(new CreateDistributionPlan(create)),
    Story.rejected(new DebtIsSettled({ debtId: firstDebt.id })),
    Story.given(tithes, new BucketClosed({ ...by, ownerId: ana })),
    Story.when(new CreateDistributionPlan(create)),
    Story.rejected(new BucketIsClosed({ bucketId: tithes.id })),
  ),
);

const changed = {
  planId: payday.id,
  ownerId: ana,
  earmarks: [{ bucketId: tithes.id, percent: 12.5 }],
  debts: [],
};

it.effect("a change replaces all the lines of a plan", () =>
  story(
    ...givenPayday,
    ...anaAsks,
    Story.when(
      new ChangeDistributionPlan({ planId: payday.id, earmarks: changed.earmarks, debts: [] }),
    ),
    Story.then(payday, new DistributionPlanChanged({ ...by, ...changed })),
    Story.replied({
      command: "ChangeDistributionPlan",
      input: { planId: payday.id, lines: `${tithes.id}=12.5%` },
    }),
    Story.query(DistributionPlanList, {}, [
      {
        ...listedPlan,
        earmarks: [{ bucketId: tithes.id, percent: 12.5, name: "Tithes" }],
        debts: [],
      },
    ]),
  ),
);

it.effect("a plan can't be changed to have no lines, or by someone else", () =>
  story(
    ...givenPayday,
    ...anaAsks,
    Story.when(new ChangeDistributionPlan({ planId: payday.id, earmarks: [], debts: [] })),
    Story.rejected(new NothingToDistribute()),
    as(ben),
    Story.when(
      new ChangeDistributionPlan({ planId: payday.id, earmarks: changed.earmarks, debts: [] }),
    ),
    Story.rejected(new DistributionPlanNotFound({ planId: payday.id })),
  ),
);

it.effect("a renamed plan frees its old name", () =>
  story(
    ...givenPayday,
    ...anaAsks,
    Story.when(
      new RenameDistributionPlan({
        planId: payday.id,
        ownerId: ana,
        currentName: "Payday",
        name: "Salary",
      }),
    ),
    Story.then(payday, new DistributionPlanRenamed({ ...by, ownerId: ana, name: "Salary" })),
    Story.then(planNameOf(ana, "Payday"), new DistributionPlanNameFreed({ planId: payday.id })),
    Story.then(planNameOf(ana, "Salary"), new DistributionPlanNameClaimed({ planId: payday.id })),
    Story.query(DistributionPlanList, {}, [{ ...listedPlan, name: "Salary" }]),
  ),
);

it.effect("a closed plan leaves the list, frees its name and can't be changed", () =>
  story(
    ...givenPayday,
    ...anaAsks,
    Story.when(
      new CloseDistributionPlan({ planId: payday.id, ownerId: ana, currentName: "Payday" }),
    ),
    Story.then(payday, new DistributionPlanClosed({ ...by, ownerId: ana })),
    Story.then(planNameOf(ana, "Payday"), new DistributionPlanNameFreed({ planId: payday.id })),
    Story.query(DistributionPlanList, {}, []),
    Story.query(DistributionPlanList, { includeClosed: true }, [{ ...listedPlan, closed: true }]),
    Story.when(
      new ChangeDistributionPlan({ planId: payday.id, earmarks: changed.earmarks, debts: [] }),
    ),
    Story.rejected(new DistributionPlanIsClosed({ planId: payday.id })),
  ),
);

it.effect("nobody sees another user's plans", () =>
  story(...givenPayday, as(ben), throughAgent, Story.query(DistributionPlanList, {}, [])),
);

it.effect("the activity log shows plans, and distributions with their lines and plan", () =>
  story(
    ...givenPayday,
    ...given(savings, new AccountOpened(opened)),
    Story.clock("2026-01-20T09:00:00Z"),
    Story.given(payday, new DistributionPlanChanged({ ...by, ...changed })),
    Story.clock("2026-01-20T10:00:00Z"),
    Story.given(
      savings,
      new MoneyDistributed({
        ...by,
        amount: 100_000,
        planId: payday.id,
        earmarks: [{ bucketId: tithes.id, percent: 12.5, amount: 12_500, heldAfter: 12_500 }],
        debts: [{ debtId: firstDebt.id, amount: 0, asked: 20_000 }],
        balanceAfter: 150_050,
        earmarkedAfter: 12_500,
        date: "2026-01-19",
      }),
    ),
    Story.clock("2026-01-20T11:00:00Z"),
    Story.given(payday, new DistributionPlanRenamed({ ...by, ownerId: ana, name: "Salary" })),
    ...anaAsks,
    Story.query(ActivityLog, {}, ({ entries }) => {
      const plan = { planId: payday.id, name: "Salary", currency: "PHP", decimals: 2 };
      const contact = { contactId: carla.id, name: "Carla" };
      const first = {
        earmarks: [
          { bucketId: tithes.id, name: "Tithes", percent: 10 },
          { goalId: house.id, name: "House", amount: 100_000 },
        ],
        debts: [{ debtId: firstDebt.id, amount: 20_000, contact }],
      };
      expect(entries.slice(0, 3)).toMatchObject([
        { kind: "distributionPlanRenamed", plan, name: { before: "Payday", after: "Salary" } },
        {
          kind: "distribution",
          entryId: EntryId.make(`${savings.id}:2`),
          amount: 100_000,
          plan,
          distribution: {
            earmarks: [{ bucketId: tithes.id, name: "Tithes", percent: 12.5, change: 12_500 }],
            debts: [{ debtId: firstDebt.id, amount: 0, asked: 20_000, contact }],
          },
        },
        {
          kind: "distributionPlanChanged",
          plan,
          lines: {
            before: first,
            after: {
              earmarks: [{ bucketId: tithes.id, name: "Tithes", percent: 12.5 }],
              debts: [],
            },
          },
        },
      ]);
      expect(entries.find(({ kind }) => kind === "distributionPlanCreated")).toMatchObject({
        plan,
        lines: { before: null, after: first },
      });
    }),
  ),
);

it.effect("a plan shows the name that its bucket has now", () =>
  story(
    ...givenPayday,
    ...anaAsks,
    Story.when(
      new RenameBucket({
        bucketId: tithes.id,
        ownerId: ana,
        currentName: "Tithes",
        name: "tithes",
      }),
    ),
    Story.then(tithes, new BucketRenamed({ ...by, ownerId: ana, name: "tithes" })),
    Story.query(DistributionPlanList, {}, ([plan]) => {
      expect(plan?.earmarks[0]?.name).toBe("tithes");
    }),
  ),
);

it.effect("a plan can't be saved with an ended goal", () =>
  story(
    ...givenThings,
    Story.given(house, new GoalAchieved({ ...by, ownerId: ana })),
    ...anaAsks,
    Story.when(new CreateDistributionPlan(create)),
    Story.rejected(new GoalIsAchieved({ goalId: house.id })),
  ),
);

it.effect("a plan can't be changed to lines that it couldn't be created with", () =>
  story(
    ...givenPayday,
    Story.given(tithes, new BucketClosed({ ...by, ownerId: ana })),
    Story.given(house, new GoalAchieved({ ...by, ownerId: ana })),
    Story.given(
      firstDebt,
      new DebtWrittenOff({ ...by, ownerId: ana, amount: 100_000, date: "2026-01-15" }),
    ),
    ...anaAsks,
    Story.when(
      new ChangeDistributionPlan({
        planId: payday.id,
        earmarks: [{ bucketId: tithes.id, percent: 5 }],
        debts: [],
      }),
    ),
    Story.rejected(new BucketIsClosed({ bucketId: tithes.id })),
    Story.when(
      new ChangeDistributionPlan({
        planId: payday.id,
        earmarks: [{ goalId: house.id, percent: 5 }],
        debts: [],
      }),
    ),
    Story.rejected(new GoalIsAchieved({ goalId: house.id })),
    Story.when(
      new ChangeDistributionPlan({
        planId: payday.id,
        earmarks: [],
        debts: [{ debtId: firstDebt.id, amount: 100 }],
      }),
    ),
    Story.rejected(new DebtIsSettled({ debtId: firstDebt.id })),
  ),
);
