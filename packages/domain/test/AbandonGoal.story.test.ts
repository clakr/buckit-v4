import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { DateBeforeOpening } from "../src/Account/DateBeforeOpening.rejection.ts";
import { EarmarkMoney, MoneyEarmarked } from "../src/Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../src/Account/EarmarkReleased.event.ts";
import { EntryId } from "../src/Account/Entry.id.ts";
import { MoveEarmark } from "../src/Account/MoveEarmark.command.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { MoneyOutRecorded, RecordMoneyOut } from "../src/Account/RecordMoneyOut.command.ts";
import { ReleaseEarmark } from "../src/Account/ReleaseEarmark.command.ts";
import { EntryReversed, ReverseEntry } from "../src/Account/ReverseEntry.command.ts";
import { TransferMoney } from "../src/Account/TransferMoney.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { DateInFuture } from "../src/DateInFuture.rejection.ts";
import { DatePassed } from "../src/DatePassed.rejection.ts";
import {
  AbandonGoal,
  GoalAbandoned,
  GoalAccountsDiffer,
  GoalStillHolds,
} from "../src/Goal/AbandonGoal.command.ts";
import { CreateGoal, GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { GoalAbandonedInAccount } from "../src/Goal/GoalAbandonedInAccount.event.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { GoalIsAbandoned } from "../src/Goal/GoalIsAbandoned.rejection.ts";
import { GoalList } from "../src/Goal/GoalList.query.ts";
import { GoalNameClaimed } from "../src/Goal/GoalNameClaimed.event.ts";
import { GoalNameFreed } from "../src/Goal/GoalNameFreed.event.ts";
import { GoalNotFound } from "../src/Goal/GoalNotFound.rejection.ts";
import { RenameGoal } from "../src/Goal/RenameGoal.command.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  cash,
  createdGoal,
  createHouse,
  given,
  givenGoal,
  givenHouseInSavings,
  givenTithesInSavings,
  goalNameOf,
  goalUsedIn,
  handlers,
  house,
  laptop,
  noTimeZone,
  opened,
  openedDollars,
  savings,
  throughAgent,
  tithes,
  onPurpose,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const by = { ownerId: ana, userId: ana, agentId: agent };
const entry = { date: "2026-01-15", userId: ana, agentId: agent };
const today = "2026-01-20";
const goalId = house.id;
const inSavings = (place: number) => EntryId.make(`${savings.id}:${place}`);
const request = {
  goalId,
  ownerId: ana,
  currentName: "House",
  accountIds: [savings.id],
  date: today,
};
const { date: _, ...undated } = request;
const abandoned = new GoalAbandoned(by);
const freed = new GoalNameFreed({ goalId });
const abandonedHere = new GoalAbandonedInAccount({ goalId });
const released = (amount: number) =>
  new EarmarkReleased({ ...entry, goalId, amount, heldAfter: 0, earmarkedAfter: 0, date: today });
const anaAsks = [
  ...at("2026-01-20T08:00:00Z"),
  as(ana),
  throughAgent,
  noTimeZone,
  onPurpose,
] as const;
const givenHouse = [
  ...given(savings, new AccountOpened(opened)),
  ...givenHouseInSavings,
  ...anaAsks,
] as const;
const givenAbandoned = [
  ...givenHouse,
  Story.given(savings, released(80_000), abandonedHere),
  Story.given(house, abandoned),
  Story.given(goalNameOf(ana, "House"), freed),
] as const;

it.effect("abandoning a goal releases what it holds in every account, all at once", () =>
  story(
    ...givenHouse,
    ...given(cash, new AccountOpened(openedDollars)),
    Story.given(
      cash,
      new MoneyEarmarked({
        ...entry,
        goalId,
        amount: 2_000,
        heldAfter: 2_000,
        earmarkedAfter: 2_000,
      }),
    ),
    Story.given(house, goalUsedIn(cash)),
    Story.when(new AbandonGoal({ ...request, accountIds: [cash.id, savings.id] })),
    Story.replied({ command: "AbandonGoal", input: { goalId, date: today } }),
    Story.then(savings, released(80_000), abandonedHere),
    Story.then(cash, released(2_000), abandonedHere),
    Story.then(house, abandoned),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
    Story.query(AccountDetails, { account: cash.id }, { unallocated: 10_000, earmarks: [] }),
    Story.query(GoalList, {}, []),
    Story.query(GoalDetails, { goal: "house" }, { state: "abandoned", overdue: false, totals: [] }),
  ),
);

it.effect("abandoning a goal leaves a bucket's earmark in the same account alone", () =>
  story(
    ...given(savings, new AccountOpened({ ...opened, openingBalance: 220_000 })),
    ...givenTithesInSavings,
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.given(
      savings,
      new MoneyEarmarked({
        ...entry,
        goalId,
        amount: 80_000,
        heldAfter: 80_000,
        earmarkedAfter: 220_000,
      }),
    ),
    Story.given(house, goalUsedIn(savings)),
    ...anaAsks,
    Story.when(new AbandonGoal(request)),
    Story.then(
      savings,
      new EarmarkReleased({ ...released(80_000), earmarkedAfter: 140_000 }),
      abandonedHere,
    ),
    Story.then(house, abandoned),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { unallocated: 80_000, earmarks: [{ bucketId: tithes.id, name: "Tithes", amount: 140_000 }] },
    ),
  ),
);

it.effect("a goal that holds nothing is abandoned without a date", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...anaAsks,
    Story.when(new AbandonGoal({ ...undated, accountIds: [] })),
    Story.replied({ command: "AbandonGoal", input: { goalId } }),
    Story.then(house, abandoned),
    Story.then(goalNameOf(ana, "House"), freed),
  ),
);

it.effect("a goal that still holds money needs today's date to be abandoned", () =>
  story(
    ...givenHouse,
    Story.when(new AbandonGoal(undated)),
    Story.rejected(new GoalStillHolds({ accountIds: [savings.id] })),
    Story.when(new AbandonGoal({ ...request, date: "2026-02-30" })),
    Story.rejected(new InvalidDate({ date: "2026-02-30" })),
    Story.when(new AbandonGoal({ ...request, date: "2026-01-21" })),
    Story.rejected(new DateInFuture({ date: "2026-01-21", latest: today })),
    Story.when(new AbandonGoal({ ...request, date: "2026-01-18" })),
    Story.rejected(new DatePassed({ date: "2026-01-18", earliest: "2026-01-19" })),
    Story.then(savings),
    Story.then(house),
  ),
);

it.effect("a goal can't be released before an account that holds money for it opened", () =>
  story(
    ...given(savings, new AccountOpened({ ...opened, date: today })),
    ...givenHouseInSavings,
    ...anaAsks,
    Story.when(new AbandonGoal({ ...request, date: "2026-01-19" })),
    Story.rejected(new DateBeforeOpening({ date: "2026-01-19", opened: today })),
    Story.then(savings),
  ),
);

it.effect("abandoning a goal needs exactly the accounts it was ever used in", () =>
  story(
    ...givenHouse,
    ...given(cash, new AccountOpened(openedDollars)),
    ...[[], [cash.id], [savings.id, cash.id], [savings.id, savings.id]].flatMap((accountIds) => [
      Story.when(new AbandonGoal({ ...request, accountIds })),
      Story.rejected(new GoalAccountsDiffer({ accountIds: [savings.id] })),
    ]),
    Story.then(savings),
    Story.then(house),
  ),
);

const money = { accountId: savings.id, amount: 1, date: "2026-01-15" };
for (const [what, command] of [
  ["an earmark", new EarmarkMoney({ ...money, goalId })],
  ["money out", new RecordMoneyOut({ ...money, goalId })],
  ["a release", new ReleaseEarmark({ ...money, goalId })],
  [
    "an earmark move from it",
    new MoveEarmark({ ...money, fromGoalId: goalId, toGoalId: laptop.id }),
  ],
  ["an earmark move to it", new MoveEarmark({ ...money, fromGoalId: laptop.id, toGoalId: goalId })],
  [
    "a transfer",
    new TransferMoney({
      fromAccountId: savings.id,
      toAccountId: cash.id,
      goalId,
      amount: 1,
      date: "2026-01-15",
    }),
  ],
  ["a new name", new RenameGoal({ goalId, ownerId: ana, currentName: "House", name: "Home" })],
  ["abandoning it again", new AbandonGoal(request)],
] as const) {
  it.effect(`an abandoned goal takes nothing new: ${what} is refused`, () =>
    story(
      ...givenAbandoned,
      ...given(cash, new AccountOpened({ ...opened, name: "Cash" })),
      ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: "Laptop" })),
      Story.when(command),
      Story.rejected(new GoalIsAbandoned({ goalId })),
      Story.then(savings),
      Story.then(cash),
      Story.then(house),
    ),
  );
}

it.effect("reversing money out leaves what it took from a goal abandoned since unallocated", () =>
  story(
    ...givenHouse,
    Story.given(
      savings,
      new MoneyOutRecorded({
        ...entry,
        amount: 80_000,
        balanceAfter: 70_050,
        earmark: { goalId, change: -80_000, heldAfter: 0, earmarkedAfter: 0 },
      }),
      abandonedHere,
    ),
    Story.when(new ReverseEntry({ entryId: inSavings(3) })),
    Story.replied({ notTakenBack: 0 }),
    Story.then(
      savings,
      new EntryReversed({
        ...entry,
        reverses: inSavings(3),
        change: 80_000,
        balanceAfter: 150_050,
        earmark: { goalId, change: 0, notTakenBack: 0, heldAfter: 0, earmarkedAfter: 0 },
      }),
    ),
    Story.query(AccountDetails, { account: savings.id }, { unallocated: 150_050, earmarks: [] }),
  ),
);

it.effect("an abandoned goal's name can be used for a new one", () =>
  story(
    ...givenAbandoned,
    Story.when(new CreateGoal({ ...createHouse, goalId: laptop.id })),
    Story.then(laptop, new GoalCreated(createdGoal)),
    Story.then(goalNameOf(ana, "House"), new GoalNameClaimed({ goalId: laptop.id })),
    Story.query(GoalDetails, { goal: "House" }, { goalId: laptop.id, state: "open" }),
  ),
);

it.effect("abandoning a goal by a name it no longer has is refused with its name now", () =>
  story(
    ...givenHouse,
    Story.when(new AbandonGoal({ ...request, currentName: "Home" })),
    Story.rejected(new NameChanged({ name: "House" })),
    Story.then(house),
  ),
);

it.effect("abandoning someone else's goal is refused as if it did not exist", () =>
  story(
    ...givenHouse,
    as(ben),
    Story.when(new AbandonGoal({ ...request, ownerId: ben, accountIds: [] })),
    Story.rejected(new GoalNotFound({ goal: goalId, similar: [] })),
    Story.when(new AbandonGoal(request)),
    Story.rejected(new NotOwner()),
    Story.then(savings),
    Story.then(house),
  ),
);

it.effect("abandoning a goal again with the same request ID records nothing new", () =>
  story(
    ...givenHouse,
    Story.when(new AbandonGoal(request), { commandId: "request-1" }),
    Story.then(savings, released(80_000), abandonedHere),
    Story.then(house, abandoned),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.when(new AbandonGoal({ ...request, accountIds: [] }), { commandId: "request-2" }),
    Story.rejected(new GoalAccountsDiffer({ accountIds: [savings.id] })),
    Story.when(new AbandonGoal(request), { commandId: "request-1" }),
    Story.replied({ command: "AbandonGoal", input: { goalId, date: today } }),
    Story.then(savings),
    Story.then(house),
  ),
);
