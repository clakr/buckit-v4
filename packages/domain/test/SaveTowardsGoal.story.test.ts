import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountNotEmpty, CloseAccount } from "../src/Account/CloseAccount.command.ts";
import {
  EarmarkMoney,
  MoneyEarmarked,
  UnallocatedFundsExceeded,
} from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { EntryList } from "../src/Account/EntryList.query.ts";
import { EarmarkMoved, MoveEarmark, SamePurpose } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { EarmarkExceeded, ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import {
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "../src/Account/TransferMoney.command.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import type { ExchangeRates } from "../src/ExchangeRate/ExchangeRates.ts";
import {
  ExchangeRateSource,
  RatesUnavailable,
} from "../src/ExchangeRate/ExchangeRateSource.external.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { GoalNotFound } from "../src/Goal/GoalNotFound.rejection.ts";
import { NotOnePurpose } from "../src/NotOnePurpose.rejection.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import { FakeRateSource } from "./FakeRateSource.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  cash,
  created,
  createdGoal,
  forTithes,
  given,
  givenBucket,
  givenGoal,
  givenHouseInSavings,
  givenTithesInSavings,
  goalUsedIn,
  handlers,
  handlersWith,
  house,
  laptop,
  listedGoal,
  noTimeZone,
  opened,
  openedDollars,
  savings,
  throughAgent,
  tithes,
  usedIn,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });
const storyWith = (...answers: Parameters<typeof FakeRateSource>) =>
  Story.make(Buckit, { layer: handlersWith(FakeRateSource(...answers)) });

const PHP = Currency.make("PHP");
const USD = Currency.make("USD");
const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const money = { accountId: savings.id, date: "2026-01-15" };
const goalId = house.id;
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);
const anaAsks = [
  ...at("2026-01-20T08:00:00Z"),
  as(ana),
  throughAgent,
  noTimeZone,
  onPurpose,
] as const;
const givenSavings = [...given(savings, new AccountOpened(opened)), ...anaAsks] as const;
/** Of the PHP 1,500.50 in savings, 800.00 is for a house that needs 2,000.00. */
const givenHouse = [...givenSavings, ...givenHouseInSavings] as const;
const pesos = (held: number, spent: number) => ({ currency: PHP, decimals: 2, held, spent });
const inSavingsNow = (amount: number) => ({
  accountId: savings.id,
  accountName: "BPI Savings",
  currency: PHP,
  decimals: 2,
  amount,
});
const spent = (amount: number, heldAfter: number) =>
  new MoneyOutRecorded({
    ...entry,
    amount,
    balanceAfter: opened.openingBalance - amount,
    earmark: { goalId, change: -amount, heldAfter, earmarkedAfter: heldAfter },
  });

it.effect("money set aside for a goal stays in the account and counts towards the target", () =>
  story(
    ...givenSavings,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.when(new EarmarkMoney({ ...money, goalId, amount: 80_000 })),
    Story.replied({ command: "EarmarkMoney", input: { goalId, amount: 80_000, date: money.date } }),
    Story.then(
      savings,
      new MoneyEarmarked({
        ...entry,
        goalId,
        amount: 80_000,
        heldAfter: 80_000,
        earmarkedAfter: 80_000,
      }),
    ),
    Story.then(house, goalUsedIn(savings)),
    Story.query(
      GoalDetails,
      { goal: goalId },
      {
        ...listedGoal,
        totals: [pesos(80_000, 0)],
        progress: { saved: 80_000, percent: 40, leftOut: [] },
        earmarks: [inSavingsNow(80_000)],
      },
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      {
        balance: 150_050,
        unallocated: 70_050,
        earmarks: [{ goalId, name: "House", amount: 80_000 }],
      },
    ),
    Story.query(EntryList, { account: savings.id }, ({ entries: [latest] }) => {
      expect(latest).toMatchObject({ kind: "earmark", earmark: { goalId, change: 80_000 } });
    }),
  ),
);

it.effect("a goal and a bucket hold money in one account side by side", () =>
  story(
    ...givenSavings,
    ...givenTithesInSavings,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.when(new EarmarkMoney({ ...money, goalId, amount: 10_051 })),
    Story.rejected(new UnallocatedFundsExceeded({ unallocated: 10_050, amount: 10_051 })),
    Story.when(new EarmarkMoney({ ...money, goalId, amount: 10_050 })),
    Story.then(
      savings,
      new MoneyEarmarked({
        ...entry,
        goalId,
        amount: 10_050,
        heldAfter: 10_050,
        earmarkedAfter: 150_050,
      }),
    ),
    Story.then(house, goalUsedIn(savings)),
    Story.query(
      AccountDetails,
      { account: savings.id },
      {
        unallocated: 0,
        earmarks: [
          { goalId, name: "House", amount: 10_050 },
          { bucketId: tithes.id, name: "Tithes", amount: 140_000 },
        ],
      },
    ),
    Story.query(
      BucketDetails,
      { bucket: tithes.id },
      { totals: [{ currency: PHP, decimals: 2, amount: 140_000 }] },
    ),
  ),
);

const both = { bucketId: tithes.id, goalId };
const transfer = { fromAccountId: savings.id, toAccountId: cash.id, amount: 1, date: money.date };
for (const [what, command] of [
  ["an earmark for both", new EarmarkMoney({ ...money, ...both, amount: 1 })],
  ["an earmark for neither", new EarmarkMoney({ ...money, amount: 1 })],
  ["a release from both", new ReleaseEarmark({ ...money, ...both, amount: 1 })],
  ["a release from neither", new ReleaseEarmark({ ...money, amount: 1 })],
  ["money out for both", new RecordMoneyOut({ ...money, ...both, amount: 1 })],
  ["a transfer for both", new TransferMoney({ ...transfer, ...both })],
  [
    "an earmark move from both",
    new MoveEarmark({
      ...money,
      fromBucketId: tithes.id,
      fromGoalId: goalId,
      toGoalId: goalId,
      amount: 1,
    }),
  ],
  ["an earmark move from neither", new MoveEarmark({ ...money, toGoalId: goalId, amount: 1 })],
  ["an earmark move to neither", new MoveEarmark({ ...money, fromGoalId: goalId, amount: 1 })],
] as const) {
  it.effect(`an earmark is for one bucket or one goal: ${what} is refused`, () =>
    story(
      ...givenHouse,
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      Story.when(command),
      Story.rejected(new NotOnePurpose()),
      Story.then(savings),
    ),
  );
}

it.effect("money can't be set aside for someone else's goal", () =>
  story(
    ...given(savings, new AccountOpened({ ...opened, ownerId: ben, userId: ben })),
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...anaAsks,
    as(ben),
    Story.when(new EarmarkMoney({ ...money, goalId, amount: 1 })),
    Story.rejected(new GoalNotFound({ goal: goalId, similar: [] })),
    Story.then(savings),
  ),
);

it.effect("what was spent from a goal still counts towards its target", () =>
  story(
    ...givenHouse,
    Story.when(new RecordMoneyOut({ ...money, goalId, amount: 30_000 })),
    Story.replied({ fromBucket: 0, fromGoal: 30_000, fromUnallocated: 0 }),
    Story.then(savings, spent(30_000, 50_000)),
    Story.query(
      GoalDetails,
      { goal: goalId },
      {
        totals: [pesos(50_000, 30_000)],
        progress: { saved: 80_000, percent: 40, leftOut: [] },
        earmarks: [inSavingsNow(50_000)],
      },
    ),
  ),
);

it.effect("only what came from the goal counts as spent when money out exceeds what it holds", () =>
  story(
    ...givenHouse,
    Story.when(new RecordMoneyOut({ ...money, goalId, amount: 100_000 })),
    Story.replied({ fromBucket: 0, fromGoal: 80_000, fromUnallocated: 20_000 }),
    Story.then(
      savings,
      new MoneyOutRecorded({
        ...entry,
        amount: 100_000,
        balanceAfter: 50_050,
        earmark: { goalId, change: -80_000, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
    Story.query(
      GoalDetails,
      { goal: goalId },
      { totals: [pesos(0, 80_000)], progress: { saved: 80_000, percent: 40, leftOut: [] } },
    ),
  ),
);

it.effect(
  "reversing money out gives it back to the goal, which then no longer counts as spent",
  () =>
    story(
      ...givenHouse,
      Story.given(savings, spent(30_000, 50_000)),
      Story.when(new ReverseEntry({ entryId: inSavings(3) })),
      Story.then(
        savings,
        new EntryReversed({
          ...entry,
          reverses: inSavings(3),
          change: 30_000,
          balanceAfter: 150_050,
          earmark: {
            goalId,
            change: 30_000,
            notTakenBack: 0,
            heldAfter: 80_000,
            earmarkedAfter: 80_000,
          },
        }),
      ),
      Story.query(GoalDetails, { goal: goalId }, { totals: [pesos(80_000, 0)] }),
    ),
);

it.effect("reversing an earmark takes it back, and nothing counts as spent", () =>
  story(
    ...givenHouse,
    Story.when(new ReverseEntry({ entryId: inSavings(2) })),
    Story.then(
      savings,
      new EntryReversed({
        ...entry,
        reverses: inSavings(2),
        change: 0,
        balanceAfter: 150_050,
        earmark: { goalId, change: -80_000, notTakenBack: 0, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
    Story.query(
      GoalDetails,
      { goal: goalId },
      { totals: [], progress: { saved: 0, percent: 0, leftOut: [] } },
    ),
  ),
);

it.effect("a release takes money from a goal without counting it as spent", () =>
  story(
    ...givenHouse,
    Story.when(new ReleaseEarmark({ ...money, goalId, amount: 80_001 })),
    Story.rejected(new EarmarkExceeded({ goalId, held: 80_000, amount: 80_001 })),
    Story.when(new ReleaseEarmark({ ...money, goalId, amount: 30_000 })),
    Story.then(
      savings,
      new EarmarkReleased({
        ...entry,
        goalId,
        amount: 30_000,
        heldAfter: 50_000,
        earmarkedAfter: 50_000,
      }),
    ),
    Story.query(GoalDetails, { goal: goalId }, { totals: [pesos(50_000, 0)] }),
  ),
);

it.effect("an earmark moves from a bucket to a goal, and between goals, in one step", () =>
  story(
    ...givenSavings,
    ...givenTithesInSavings,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: "Laptop" })),
    Story.when(
      new MoveEarmark({ ...money, fromBucketId: tithes.id, toGoalId: goalId, amount: 40_000 }),
    ),
    Story.replied({
      command: "MoveEarmark",
      input: { fromBucketId: tithes.id, toGoalId: goalId, amount: 40_000, date: money.date },
    }),
    Story.then(
      savings,
      new EarmarkMoved({
        ...entry,
        amount: 40_000,
        from: { bucketId: tithes.id, heldAfter: 100_000 },
        to: { goalId, heldAfter: 40_000 },
      }),
    ),
    Story.then(house, goalUsedIn(savings)),
    Story.when(
      new MoveEarmark({ ...money, fromGoalId: goalId, toGoalId: laptop.id, amount: 15_000 }),
    ),
    Story.then(
      savings,
      new EarmarkMoved({
        ...entry,
        amount: 15_000,
        from: { goalId, heldAfter: 25_000 },
        to: { goalId: laptop.id, heldAfter: 15_000 },
      }),
    ),
    Story.then(laptop, goalUsedIn(savings)),
    Story.when(new MoveEarmark({ ...money, fromGoalId: goalId, toGoalId: goalId, amount: 1 })),
    Story.rejected(new SamePurpose()),
    Story.query(
      AccountDetails,
      { account: savings.id },
      {
        unallocated: 10_050,
        earmarks: [
          { goalId, name: "House", amount: 25_000 },
          { goalId: laptop.id, name: "Laptop", amount: 15_000 },
          { bucketId: tithes.id, name: "Tithes", amount: 100_000 },
        ],
      },
    ),
    Story.query(GoalDetails, { goal: goalId }, { totals: [pesos(25_000, 0)] }),
  ),
);

it.effect("an earmark moves from a goal to a bucket in one step", () =>
  story(
    ...givenHouse,
    ...givenBucket(tithes, new BucketCreated(created)),
    Story.when(
      new MoveEarmark({ ...money, fromGoalId: goalId, toBucketId: tithes.id, amount: 80_000 }),
    ),
    Story.then(
      savings,
      new EarmarkMoved({
        ...entry,
        amount: 80_000,
        from: { goalId, heldAfter: 0 },
        to: { bucketId: tithes.id, heldAfter: 80_000 },
      }),
    ),
    Story.then(tithes, usedIn(savings)),
    Story.query(AccountDetails, { account: savings.id }, { earmarks: [forTithes(80_000)] }),
  ),
);

it.effect("a transfer that names a goal takes its earmark along, and nothing counts as spent", () =>
  story(
    ...givenHouse,
    ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 0 })),
    Story.when(new TransferMoney({ ...transfer, goalId, amount: 30_000 })),
    Story.then(
      savings,
      new TransferSent({
        ...entry,
        amount: 30_000,
        balanceAfter: 120_050,
        otherSide: { entryId: inCash(2), accountId: cash.id, amount: 30_000 },
        earmark: { goalId, change: -30_000, heldAfter: 50_000, earmarkedAfter: 50_000 },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...entry,
        amount: 30_000,
        balanceAfter: 30_000,
        otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 30_000 },
        earmark: { goalId, change: 30_000, heldAfter: 30_000, earmarkedAfter: 30_000 },
      }),
    ),
    Story.then(house, goalUsedIn(cash)),
    Story.query(
      GoalDetails,
      { goal: goalId },
      {
        totals: [pesos(80_000, 0)],
        earmarks: [
          inSavingsNow(50_000),
          { ...inSavingsNow(30_000), accountId: cash.id, accountName: "Cash" },
        ],
      },
    ),
  ),
);

it.effect(
  "an account that holds money for a goal can't close, and the refusal names the goal",
  () =>
    story(
      ...givenHouse,
      Story.when(
        new CloseAccount({ accountId: savings.id, ownerId: ana, currentName: "BPI Savings" }),
      ),
      Story.rejected(
        new AccountNotEmpty({ balance: 150_050, earmarks: [{ goalId, amount: 80_000 }] }),
      ),
    ),
);

/** One dollar is 50 pesos. */
const rates = {
  PHP: { perEuro: 60, date: "2026-01-20" },
  USD: { perEuro: 1.2, date: "2026-01-19" },
} satisfies ExchangeRates;
const asked = Story.call(ExchangeRateSource.latest, undefined);
const dollarsForHouse = new MoneyEarmarked({
  ...entry,
  goalId,
  amount: 2_500,
  heldAfter: 2_500,
  earmarkedAfter: 2_500,
});
const givenTwoCurrencies = [
  ...givenHouse,
  ...given(cash, new AccountOpened(openedDollars)),
  Story.given(cash, dollarsForHouse),
  Story.given(house, goalUsedIn(cash)),
] as const;
const realTotals = [pesos(80_000, 0), { currency: USD, decimals: 2, held: 2_500, spent: 0 }];

it.effect("progress across currencies is an estimate beside the real amounts", () =>
  storyWith(rates)(
    ...givenTwoCurrencies,
    // PHP 800.00 + USD 25.00 at 50.
    Story.query(
      GoalDetails,
      { goal: goalId },
      {
        totals: realTotals,
        progress: { saved: 205_000, percent: 102, ratesFrom: "2026-01-19", leftOut: [] },
        state: "open",
      },
    ),
    asked,
    Story.returned(ExchangeRateSource.latest, rates),
  ),
);

it.effect("a currency without a rate is left out of the progress and named", () =>
  storyWith("fails")(
    ...givenTwoCurrencies,
    Story.query(
      GoalDetails,
      { goal: goalId },
      { totals: realTotals, progress: { saved: 80_000, percent: 40, leftOut: [USD] } },
    ),
    asked,
    Story.failed(ExchangeRateSource.latest, new RatesUnavailable()),
  ),
);

it.effect("when nothing can be converted, the progress says why it is missing", () =>
  storyWith("fails")(
    ...anaAsks,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...given(cash, new AccountOpened(openedDollars)),
    Story.given(cash, dollarsForHouse),
    Story.query(GoalDetails, { goal: goalId }, { progress: { missingBecause: "noRates" } }),
    asked,
    Story.failed(ExchangeRateSource.latest, new RatesUnavailable()),
  ),
);

it.effect("progress is rounded down, so a goal that isn't there yet never says 100 percent", () =>
  story(
    ...givenSavings,
    ...givenGoal(
      house,
      new GoalCreated({ ...createdGoal, target: { ...createdGoal.target, amount: 80_001 } }),
    ),
    Story.given(
      savings,
      new MoneyEarmarked({
        ...entry,
        goalId,
        amount: 80_000,
        heldAfter: 80_000,
        earmarkedAfter: 80_000,
      }),
    ),
    Story.query(
      GoalDetails,
      { goal: goalId },
      { progress: { saved: 80_000, percent: 99, leftOut: [] } },
    ),
  ),
);

const savedOf = (target: number, held: number) =>
  [
    ...givenSavings,
    ...givenGoal(
      house,
      new GoalCreated({ ...createdGoal, target: { ...createdGoal.target, amount: target } }),
    ),
    Story.given(
      savings,
      new MoneyEarmarked({ ...entry, goalId, amount: held, heldAfter: held, earmarkedAfter: held }),
    ),
  ] as const;

for (const percent of [29, 57, 58, 100]) {
  it.effect(`exactly ${percent} percent is shown as ${percent}`, () =>
    story(
      ...savedOf(100_000, percent * 1_000),
      Story.query(
        GoalDetails,
        { goal: goalId },
        { progress: { saved: percent * 1_000, percent, leftOut: [] } },
      ),
    ),
  );
}

/** One dollar is 49.9999 pesos, so USD 1.00 is just short of PHP 50.00. */
const justShort = {
  PHP: { perEuro: 49.9999, date: "2026-01-20" },
  USD: { perEuro: 1, date: "2026-01-20" },
} satisfies ExchangeRates;

it.effect("converted money that is just short of the target doesn't say 100 percent", () =>
  storyWith(justShort)(
    ...anaAsks,
    ...givenGoal(
      house,
      new GoalCreated({ ...createdGoal, target: { ...createdGoal.target, amount: 5_000 } }),
    ),
    ...given(cash, new AccountOpened(openedDollars)),
    Story.given(
      cash,
      new MoneyEarmarked({
        ...entry,
        goalId,
        amount: 100,
        heldAfter: 100,
        earmarkedAfter: 100,
      }),
    ),
    Story.query(
      GoalDetails,
      { goal: goalId },
      { progress: { saved: 4_999, percent: 99, ratesFrom: "2026-01-20", leftOut: [] } },
    ),
    asked,
    Story.returned(ExchangeRateSource.latest, justShort),
  ),
);

it.effect("the overview shows every open goal with its progress and real amounts", () =>
  story(
    ...givenHouse,
    Story.query(
      Overview,
      {},
      {
        goals: [
          {
            goalId,
            name: "House",
            target: createdGoal.target,
            deadline: "2026-06-30",
            state: "open",
            overdue: false,
            totals: [pesos(80_000, 0)],
            progress: { saved: 80_000, percent: 40, leftOut: [] },
          },
        ],
        totals: [{ currency: PHP, decimals: 2, balance: 150_050, unallocated: 70_050 }],
      },
    ),
  ),
);
