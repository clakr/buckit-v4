import { Story } from "@alchemy.run/domain/Story";
import { expect, it } from "@effect/vitest";
import { EarmarkMoney } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { MoveEarmark } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import {
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "../src/Account/TransferMoney.command.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { AbandonGoal, GoalAbandoned } from "../src/Goal/AbandonGoal.command.ts";
import { AchieveGoal, GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { GoalChanged } from "../src/Goal/ChangeGoal.command.ts";
import { CreateGoal, GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { GoalIsAbandoned } from "../src/Goal/GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "../src/Goal/GoalIsAchieved.rejection.ts";
import { GoalList } from "../src/Goal/GoalList.query.ts";
import { GoalNameClaimed } from "../src/Goal/GoalNameClaimed.event.ts";
import { GoalNameFreed } from "../src/Goal/GoalNameFreed.event.ts";
import { GoalNotFound } from "../src/Goal/GoalNotFound.rejection.ts";
import { RenameGoal } from "../src/Goal/RenameGoal.command.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  cash,
  created,
  createdGoal,
  createHouse,
  given,
  givenBucket,
  givenGoal,
  givenHouseInSavings,
  goalNameOf,
  goalUsedIn,
  handlers,
  house,
  laptop,
  listedGoal,
  noTimeZone,
  opened,
  savings,
  throughAgent,
  tithes,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { ownerId: ana, userId: ana, agentId: agent };
const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const money = { accountId: savings.id, date: "2026-01-15" };
const goalId = house.id;
const pesos = { currency: opened.currency, decimals: 2 };
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const inCash = (place: number) => EntryId.make(`${cash.id}:${place}`);
const request = { goalId, ownerId: ana, currentName: "House" };
const achieved = new GoalAchieved(by);
const freed = new GoalNameFreed({ goalId });
const anaAsks = [
  ...at("2026-01-20T08:00:00Z"),
  as(ana),
  throughAgent,
  noTimeZone,
  onPurpose,
] as const;
/** Of the PHP 1,500.50 in savings, 800.00 is for the house. */
const givenHouse = [
  ...given(savings, new AccountOpened(opened)),
  ...givenHouseInSavings,
  ...anaAsks,
] as const;
const givenAchieved = [
  ...givenHouse,
  Story.given(house, achieved),
  Story.given(goalNameOf(ana, "House"), freed),
] as const;
const allSpent = new MoneyOutRecorded({
  ...entry,
  amount: 80_000,
  balanceAfter: 70_050,
  earmark: { goalId, change: -80_000, heldAfter: 0, earmarkedAfter: 0 },
});

it.effect(
  "a goal is achieved when its owner says so, whatever its progress, and keeps its money",
  () =>
    story(
      ...givenHouse,
      Story.when(new AchieveGoal(request)),
      Story.replied({ command: "AchieveGoal", input: {} }),
      Story.then(house, achieved),
      Story.then(goalNameOf(ana, "House"), freed),
      Story.query(GoalDetails, { goal: goalId }, ({ state, totals, progress }) => {
        expect({ state, totals, progress }).toEqual({
          state: "achieved",
          totals: [{ ...pesos, held: 80_000, spent: 0 }],
          progress: undefined,
        });
      }),
    ),
);

it.effect("a goal that holds its whole target stays open until its owner says it is achieved", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenHouseInSavings,
    Story.given(
      house,
      new GoalChanged({
        ...by,
        target: { ...createdGoal.target, amount: 80_000 },
        deadline: createdGoal.deadline,
      }),
    ),
    ...anaAsks,
    Story.query(
      GoalDetails,
      { goal: goalId },
      { state: "open", progress: { saved: 80_000, percent: 100, leftOut: [] } },
    ),
  ),
);

it.effect("an achieved goal is never overdue", () =>
  story(
    ...givenAchieved,
    ...at("2026-08-01T08:00:00Z"),
    Story.query(GoalDetails, { goal: goalId }, { state: "achieved", overdue: false }),
  ),
);

it.effect(
  "an achieved goal can still be spent from, and leaves the lists once it holds nothing",
  () =>
    story(
      ...givenAchieved,
      Story.query(GoalList, {}, ({ length }) => expect(length).toBe(1)),
      Story.query(Overview, {}, ({ goals }) => expect(goals).toHaveLength(1)),
      Story.when(new RecordMoneyOut({ ...money, goalId, amount: 80_000 })),
      Story.replied({ fromBucket: 0, fromGoal: 80_000, fromUnallocated: 0 }),
      Story.then(savings, allSpent),
      Story.query(GoalList, {}, []),
      Story.query(Overview, {}, ({ goals }) => expect(goals).toEqual([])),
      Story.query(GoalList, { includeEnded: true }, ({ length }) => expect(length).toBe(1)),
      Story.query(
        GoalDetails,
        { goal: "house" },
        { state: "achieved", totals: [{ ...pesos, held: 0, spent: 80_000 }] },
      ),
    ),
);

it.effect("what an achieved goal holds can be released", () =>
  story(
    ...givenAchieved,
    Story.when(new ReleaseEarmark({ ...money, goalId, amount: 80_000 })),
    Story.then(
      savings,
      new EarmarkReleased({ ...entry, goalId, amount: 80_000, heldAfter: 0, earmarkedAfter: 0 }),
    ),
    Story.query(GoalList, {}, []),
  ),
);

it.effect("what an achieved goal holds can go to another account with a transfer", () =>
  story(
    ...givenAchieved,
    ...given(cash, new AccountOpened({ ...opened, name: "Cash", openingBalance: 0 })),
    Story.when(
      new TransferMoney({
        fromAccountId: savings.id,
        toAccountId: cash.id,
        goalId,
        amount: 80_000,
        date: money.date,
      }),
    ),
    Story.then(
      savings,
      new TransferSent({
        ...entry,
        amount: 80_000,
        balanceAfter: 70_050,
        otherSide: { entryId: inCash(2), accountId: cash.id, amount: 80_000 },
        earmark: { goalId, change: -80_000, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
    Story.then(
      cash,
      new TransferReceived({
        ...entry,
        amount: 80_000,
        balanceAfter: 80_000,
        otherSide: { entryId: inSavings(3), accountId: savings.id, amount: 80_000 },
        earmark: { goalId, change: 80_000, heldAfter: 80_000, earmarkedAfter: 80_000 },
      }),
    ),
    Story.then(house, goalUsedIn(cash)),
    Story.query(GoalDetails, { goal: goalId }, { totals: [{ ...pesos, held: 80_000, spent: 0 }] }),
  ),
);

it.effect("reversing money out gives it back to an achieved goal, which is then listed again", () =>
  story(
    ...givenAchieved,
    Story.given(savings, allSpent),
    Story.query(GoalList, {}, []),
    Story.when(new ReverseEntry({ entryId: inSavings(3) })),
    Story.then(
      savings,
      new EntryReversed({
        ...entry,
        reverses: inSavings(3),
        change: 80_000,
        balanceAfter: 150_050,
        earmark: {
          goalId,
          change: 80_000,
          notTakenBack: 0,
          heldAfter: 80_000,
          earmarkedAfter: 80_000,
        },
      }),
    ),
    Story.query(GoalList, {}, ({ length }) => expect(length).toBe(1)),
  ),
);

for (const [what, command] of [
  ["an earmark", new EarmarkMoney({ ...money, goalId, amount: 1 })],
  [
    "an earmark move to it",
    new MoveEarmark({ ...money, fromBucketId: tithes.id, toGoalId: goalId, amount: 1 }),
  ],
  ["a new name", new RenameGoal({ ...request, name: "Home" })],
  ["abandoning it", new AbandonGoal({ ...request, accountIds: [], date: "2026-01-20" })],
  ["achieving it again", new AchieveGoal(request)],
] as const) {
  it.effect(`an achieved goal takes nothing new: ${what} is refused`, () =>
    story(
      ...givenAchieved,
      ...givenBucket(tithes, new BucketCreated(created)),
      Story.when(command),
      Story.rejected(new GoalIsAchieved({ goalId })),
      Story.then(savings),
      Story.then(house),
    ),
  );
}

it.effect("an achieved goal's name can be used for a new one, which that name then finds", () =>
  story(
    ...givenAchieved,
    Story.when(new CreateGoal({ ...createHouse, goalId: laptop.id })),
    Story.then(laptop, new GoalCreated(createdGoal)),
    Story.then(goalNameOf(ana, "House"), new GoalNameClaimed({ goalId: laptop.id })),
    Story.query(GoalDetails, { goal: "House" }, { ...listedGoal, goalId: laptop.id }),
  ),
);

it.effect("an abandoned goal can't be achieved", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.given(house, new GoalAbandoned(by)),
    ...anaAsks,
    Story.when(new AchieveGoal(request)),
    Story.rejected(new GoalIsAbandoned({ goalId })),
  ),
);

it.effect("achieving a goal by a name it no longer has is refused with its name now", () =>
  story(
    ...givenHouse,
    Story.when(new AchieveGoal({ ...request, currentName: "Home" })),
    Story.rejected(new NameChanged({ name: "House" })),
    Story.then(house),
  ),
);

it.effect("achieving someone else's goal is refused as if it did not exist", () =>
  story(
    ...givenHouse,
    as(ben),
    Story.when(new AchieveGoal({ ...request, ownerId: ben })),
    Story.rejected(new GoalNotFound({ goal: goalId, similar: [] })),
    Story.when(new AchieveGoal(request)),
    Story.rejected(new NotOwner()),
    Story.then(house),
  ),
);

it.effect("achieving a goal again with the same request ID records nothing new", () =>
  story(
    ...givenHouse,
    Story.when(new AchieveGoal(request), { commandId: "request-1" }),
    Story.then(house, achieved),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.when(new AchieveGoal(request), { commandId: "request-1" }),
    Story.replied({ command: "AchieveGoal", input: {} }),
    Story.then(house),
  ),
);
