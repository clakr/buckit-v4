import { CommandIdReused } from "@alchemy.run/domain";
import { type Step, Story } from "@alchemy.run/domain/Story";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountNameClaim } from "../src/Account/AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "../src/Account/AccountNameClaim.id.ts";
import { AccountNameClaimed } from "../src/Account/AccountNameClaimed.event.ts";
import { MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { AgentId } from "../src/Agent.id.ts";
import { Bucket } from "../src/Bucket/Bucket.aggregate.ts";
import { BucketId } from "../src/Bucket/Bucket.id.ts";
import { BucketNameClaim } from "../src/Bucket/BucketNameClaim.aggregate.ts";
import { bucketNameClaimId } from "../src/Bucket/BucketNameClaim.id.ts";
import { BucketNameClaimed } from "../src/Bucket/BucketNameClaimed.event.ts";
import { BucketUsedInAccount } from "../src/Bucket/BucketUsedInAccount.event.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { BuckitHandlers } from "../src/Buckit.model.ts";
import { CanUsePurpose } from "../src/CanUsePurpose.context.ts";
import { Contact } from "../src/Contact/Contact.aggregate.ts";
import { ContactId } from "../src/Contact/Contact.id.ts";
import { ContactNameClaim } from "../src/Contact/ContactNameClaim.aggregate.ts";
import { contactNameClaimId } from "../src/Contact/ContactNameClaim.id.ts";
import { ContactNameClaimed } from "../src/Contact/ContactNameClaimed.event.ts";
import { ContactCreated } from "../src/Contact/CreateContact.command.ts";
import { Currency } from "../src/Currency.ts";
import { CurrentAgent } from "../src/CurrentAgent.context.ts";
import { CurrentEmail } from "../src/CurrentEmail.context.ts";
import { CurrentTimeZone } from "../src/CurrentTimeZone.context.ts";
import { CurrentUser } from "../src/CurrentUser.context.ts";
import { Debt } from "../src/Debt/Debt.aggregate.ts";
import { DebtId } from "../src/Debt/Debt.id.ts";
import type { DistributionPlanCreated } from "../src/DistributionPlan/CreateDistributionPlan.command.ts";
import { DistributionPlan } from "../src/DistributionPlan/DistributionPlan.aggregate.ts";
import { DistributionPlanId } from "../src/DistributionPlan/DistributionPlan.id.ts";
import { DistributionPlanNameClaim } from "../src/DistributionPlan/DistributionPlanNameClaim.aggregate.ts";
import { planNameClaimId } from "../src/DistributionPlan/DistributionPlanNameClaim.id.ts";
import { DistributionPlanNameClaimed } from "../src/DistributionPlan/DistributionPlanNameClaimed.event.ts";
import { CreateGoal, GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { Goal } from "../src/Goal/Goal.aggregate.ts";
import { GoalId } from "../src/Goal/Goal.id.ts";
import { GoalNameClaim } from "../src/Goal/GoalNameClaim.aggregate.ts";
import { goalNameClaimId } from "../src/Goal/GoalNameClaim.id.ts";
import { GoalNameClaimed } from "../src/Goal/GoalNameClaimed.event.ts";
import { GoalUsedInAccount } from "../src/Goal/GoalUsedInAccount.event.ts";
import { UserId } from "../src/User.id.ts";
import { FakePeople } from "./FakePeople.ts";
import { FakeRateSource } from "./FakeRateSource.ts";
import { MemoryEntryStore } from "./MemoryEntryStore.ts";
import { MemoryHistoryStore } from "./MemoryHistoryStore.ts";
import { MemoryRateStore } from "./MemoryRateStore.ts";

export const handlersWith = (source: ReturnType<typeof FakeRateSource>) =>
  BuckitHandlers.pipe(
    Layer.provide([MemoryEntryStore, MemoryHistoryStore, MemoryRateStore, FakePeople, source]),
  );

/** The handlers for a story that never asks for exchange rates. */
export const handlers = handlersWith(FakeRateSource());

export const ana = UserId.make("user-ana");
export const ben = UserId.make("user-ben");
export const cal = UserId.make("user-cal");
export const agent = AgentId.make("agent-1");
export const savings = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a01"));
export const cash = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a02"));
export const tithes = Bucket.ref(BucketId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7b01"));
export const trip = Bucket.ref(BucketId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7b02"));

export const house = Goal.ref(GoalId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7c01"));
export const laptop = Goal.ref(GoalId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7c02"));

export const carla = Contact.ref(ContactId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7d01"));
export const dan = Contact.ref(ContactId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7d02"));

export const firstDebt = Debt.ref(DebtId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7e01"));
export const otherDebt = Debt.ref(DebtId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7e02"));

export const as = (user: UserId) => Story.provide(CurrentUser, user);
export const throughAgent = Story.provide(CurrentAgent, agent);
export const noTimeZone = Story.provide(CurrentTimeZone, null);
/** Whether the user is on the bucket or goal that they take money from. */
export const onPurpose = Story.provide(CanUsePurpose, true);
export const notOnPurpose = Story.provide(CanUsePurpose, false);
export const withEmail = (email: string) => Story.provide(CurrentEmail, email);

export const opened = {
  ownerId: ana,
  name: "BPI Savings",
  currency: Currency.make("PHP"),
  decimals: 2,
  openingBalance: 150_050,
  date: "2025-12-31",
  userId: ana,
  agentId: agent,
};

/** An account in another currency, holding USD 100.00. */
export const openedDollars = {
  ...opened,
  name: "Dollars",
  currency: Currency.make("USD"),
  openingBalance: 10_000,
};

export const listed = {
  accountId: savings.id,
  ownerId: ana,
  name: "BPI Savings",
  currency: Currency.make("PHP"),
  decimals: 2,
  balance: 150_050,
  overdrawn: false,
  unallocated: 150_050,
  overEarmarked: false,
  earmarks: [],
  closed: false,
};

export const nameOf = (owner: UserId, name: string) =>
  AccountNameClaim.ref(accountNameClaimId(owner, name));

export const given = (account: typeof savings, event: AccountOpened) =>
  [
    Story.given(account, event),
    Story.given(
      nameOf(event.ownerId, event.name),
      new AccountNameClaimed({ accountId: account.id }),
    ),
  ] as const;

export const created = { ownerId: ana, name: "Tithes", userId: ana, agentId: agent };

/** What an account shows it holds for a bucket. */
export const forTithes = (amount: number) => ({ bucketId: tithes.id, name: "Tithes", amount });
export const forTrip = (amount: number) => ({ bucketId: trip.id, name: "Trip", amount });

export const bucketNameOf = (owner: UserId, name: string) =>
  BucketNameClaim.ref(bucketNameClaimId(owner, name));

export const givenBucket = (bucket: typeof tithes, event: BucketCreated) =>
  [
    Story.given(bucket, event),
    Story.given(
      bucketNameOf(event.ownerId, event.name),
      new BucketNameClaimed({ bucketId: bucket.id }),
    ),
  ] as const;

/** The first money set aside for a bucket in an account. */
export const usedIn = (account: typeof savings) =>
  new BucketUsedInAccount({ accountId: account.id });

/** PHP 2,000.00 for a house by the end of June. */
export const createdGoal = {
  ownerId: ana,
  name: "House",
  target: { amount: 200_000, currency: Currency.make("PHP"), decimals: 2 },
  deadline: "2026-06-30",
  userId: ana,
  agentId: agent,
};

export const createHouse = new CreateGoal({
  goalId: house.id,
  ownerId: ana,
  name: "House",
  target: { amount: 200_000, currency: "PHP" },
  deadline: "2026-06-30",
});

/** How a goal reads that holds nothing yet. */
export const listedGoal = {
  goalId: house.id,
  ownerId: ana,
  name: "House",
  target: createdGoal.target,
  deadline: "2026-06-30",
  state: "open",
  overdue: false,
  totals: [],
  progress: { saved: 0, percent: 0, leftOut: [] },
  earmarks: [],
} as const;

export const goalNameOf = (owner: UserId, name: string) =>
  GoalNameClaim.ref(goalNameClaimId(owner, name));

export const givenGoal = (goal: typeof house, event: GoalCreated) =>
  [
    Story.given(goal, event),
    Story.given(goalNameOf(event.ownerId, event.name), new GoalNameClaimed({ goalId: goal.id })),
  ] as const;

/** The first money set aside for a goal in an account. */
export const goalUsedIn = (account: typeof savings) =>
  new GoalUsedInAccount({ accountId: account.id });

/** Of the PHP 1,500.50 in savings, 800.00 is for the house. */
export const givenHouseInSavings = [
  ...givenGoal(house, new GoalCreated(createdGoal)),
  Story.given(
    savings,
    new MoneyEarmarked({
      goalId: house.id,
      amount: 80_000,
      heldAfter: 80_000,
      earmarkedAfter: 80_000,
      date: "2026-01-15",
      userId: ana,
      agentId: agent,
    }),
  ),
  Story.given(house, goalUsedIn(savings)),
] as const;

export const createdContact = { ownerId: ana, name: "Carla", userId: ana, agentId: agent };

export const contactNameOf = (owner: UserId, name: string) =>
  ContactNameClaim.ref(contactNameClaimId(owner, name));

export const givenContact = (contact: typeof carla, event: ContactCreated) =>
  [
    Story.given(contact, event),
    Story.given(
      contactNameOf(event.ownerId, event.name),
      new ContactNameClaimed({ contactId: contact.id }),
    ),
  ] as const;

/** Carla owes PHP 1,000.00, without any account involved. */
export const startedDebt = {
  debtId: firstDebt.id,
  ownerId: ana,
  contactId: carla.id,
  direction: "owedToUser",
  amount: 100_000,
  currency: Currency.make("PHP"),
  decimals: 2,
  date: "2026-01-10",
  userId: ana,
  agentId: agent,
} as const;

/** How that debt reads before any payment. */
export const listedDebt = {
  debtId: firstDebt.id,
  direction: "owedToUser",
  amount: 100_000,
  currency: startedDebt.currency,
  decimals: 2,
  outstanding: 100_000,
  date: "2026-01-10",
  contact: { contactId: carla.id, name: "Carla" },
  settled: false,
} as const;

export const payday = DistributionPlan.ref(
  DistributionPlanId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7f01"),
);

/** Of any PHP amount, 10% for tithes, PHP 1,000.00 for the house and PHP 200.00 to Carla. */
export const createdPlan = {
  planId: payday.id,
  ownerId: ana,
  name: "Payday",
  currency: Currency.make("PHP"),
  decimals: 2,
  earmarks: [
    { bucketId: tithes.id, percent: 10 },
    { goalId: house.id, amount: 100_000 },
  ],
  debts: [{ debtId: firstDebt.id, amount: 20_000 }],
  userId: ana,
  agentId: agent,
} as const;

/** How that plan reads. */
export const listedPlan = {
  planId: payday.id,
  name: "Payday",
  currency: createdPlan.currency,
  decimals: 2,
  earmarks: [
    { bucketId: tithes.id, percent: 10, name: "Tithes" },
    { goalId: house.id, amount: 100_000, name: "House" },
  ],
  debts: [
    { debtId: firstDebt.id, amount: 20_000, contact: { contactId: carla.id, name: "Carla" } },
  ],
  closed: false,
} as const;

export const planNameOf = (owner: UserId, name: string) =>
  DistributionPlanNameClaim.ref(planNameClaimId(owner, name));

export const givenPlan = (plan: typeof payday, event: DistributionPlanCreated) =>
  [
    Story.given(plan, event),
    Story.given(
      planNameOf(event.ownerId, event.name),
      new DistributionPlanNameClaimed({ planId: plan.id }),
    ),
  ] as const;

const savingsTithes = {
  bucketId: tithes.id,
  amount: 140_000,
  heldAfter: 140_000,
  earmarkedAfter: 140_000,
};

/** Of the PHP 1,500.50 in savings, 1,400.00 is for tithes. */
export const givenTithesInSavings = [
  ...givenBucket(tithes, new BucketCreated(created)),
  Story.given(
    savings,
    new MoneyEarmarked({ ...savingsTithes, date: "2026-01-15", userId: ana, agentId: agent }),
  ),
  Story.given(tithes, usedIn(savings)),
] as const;

// Story.rejected takes only what a command declares, and the framework adds this one to them all.
export const refusedAsReused = (commandId: string): Step =>
  Story.rejected(new CommandIdReused({ commandId }));

/** Moves the time for commands and for queries, which a story's own clock leaves behind. */
export const at = (time: string) => {
  const millis = Date.parse(time);
  const nanos = BigInt(millis) * 1_000_000n;
  return [
    Story.clock(time),
    Story.provide(Clock.Clock, {
      currentTimeMillisUnsafe: () => millis,
      currentTimeMillis: Effect.succeed(millis),
      currentTimeNanosUnsafe: () => nanos,
      currentTimeNanos: Effect.succeed(nanos),
      monotonicTimeNanosUnsafe: () => nanos,
      monotonicTimeNanos: Effect.succeed(nanos),
      sleep: () => Effect.void,
    }),
  ] as const;
};
