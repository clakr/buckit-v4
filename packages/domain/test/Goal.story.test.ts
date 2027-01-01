import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { BucketCreated } from "../src/Bucket/CreateBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import {
  CreateGoal,
  GoalAlreadyExists,
  GoalCreated,
  InvalidGoalId,
} from "../src/Goal/CreateGoal.command.ts";
import { DeadlinePassed } from "../src/Goal/DeadlinePassed.rejection.ts";
import { GoalId } from "../src/Goal/Goal.id.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { GoalList } from "../src/Goal/GoalList.query.ts";
import { GoalNameClaimed } from "../src/Goal/GoalNameClaimed.event.ts";
import { GoalNameTaken } from "../src/Goal/GoalNameTaken.rejection.ts";
import { GoalNotFound } from "../src/Goal/GoalNotFound.rejection.ts";
import { SeveralGoalsMatch } from "../src/Goal/SeveralGoalsMatch.rejection.ts";
import { InexactAmount } from "../src/InexactAmount.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { TimeZoneSet } from "../src/Settings/SetTimeZone.command.ts";
import { Settings } from "../src/Settings/Settings.aggregate.ts";
import { UnknownCurrency } from "../src/UnknownCurrency.rejection.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  created,
  createdGoal,
  createHouse,
  givenBucket,
  givenGoal,
  goalNameOf,
  handlers,
  house,
  laptop,
  listedGoal,
  noTimeZone,
  throughAgent,
  tithes,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });
const anaAsks = [...at("2026-01-20T08:00:00Z"), as(ana), throughAgent, noTimeZone] as const;
const claimed = new GoalNameClaimed({ goalId: house.id });

it.effect("a user creates a goal with a target and a deadline, and sees it listed", () =>
  story(
    ...anaAsks,
    Story.when(createHouse),
    Story.then(house, new GoalCreated(createdGoal)),
    Story.then(goalNameOf(ana, "House"), claimed),
    Story.query(GoalList, {}, [listedGoal]),
    Story.query(GoalDetails, { goal: house.id }, listedGoal),
    Story.query(GoalDetails, { goal: " HOUSE " }, listedGoal),
  ),
);

it.effect("goals are listed in alphabetical order", () =>
  story(
    ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: "laptop" })),
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...anaAsks,
    Story.query(GoalList, {}, [listedGoal, { ...listedGoal, goalId: laptop.id, name: "laptop" }]),
  ),
);

it.effect("a goal that isn't found is refused with the open ones whose names contain it", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    as(ana),
    Story.query(GoalDetails, { goal: "hou" }),
    Story.rejected(
      new GoalNotFound({ goal: "hou", similar: [{ goalId: house.id, name: "House" }] }),
    ),
  ),
);

it.effect("a request that matches several goals is refused with the matches listed", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: house.id })),
    as(ana),
    Story.query(GoalDetails, { goal: house.id }),
    Story.rejected(
      new SeveralGoalsMatch({
        goal: house.id,
        matches: [
          { goalId: laptop.id, name: house.id },
          { goalId: house.id, name: "House" },
        ],
      }),
    ),
  ),
);

it.effect("two open goals of one owner can't share a name, but a goal and a bucket can", () =>
  story(
    ...givenBucket(tithes, new BucketCreated({ ...created, name: "House" })),
    ...anaAsks,
    Story.when(createHouse),
    Story.then(house, new GoalCreated(createdGoal)),
    Story.then(goalNameOf(ana, "House"), claimed),
    Story.when(new CreateGoal({ ...createHouse, goalId: laptop.id, name: " house " })),
    Story.rejected(new GoalNameTaken({ goalId: house.id })),
    Story.then(laptop),
  ),
);

it.effect("a user never sees or creates someone else's goal", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...anaAsks,
    as(ben),
    Story.query(GoalList, { includeEnded: true }, []),
    Story.query(GoalDetails, { goal: house.id }),
    Story.rejected(new GoalNotFound({ goal: house.id, similar: [] })),
    Story.when(new CreateGoal({ ...createHouse, goalId: laptop.id })),
    Story.rejected(new NotOwner()),
  ),
);

it.effect("a goal's ID can't be used for a second goal", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    ...anaAsks,
    Story.when(new CreateGoal({ ...createHouse, name: "Other" })),
    Story.rejected(new GoalAlreadyExists({ goalId: house.id })),
    Story.then(house),
  ),
);

const notUuid = GoalId.make("house");
const target = { amount: 200_000, currency: "PHP" };
for (const [what, change, refusal] of [
  ["an ID that isn't a UUID", { goalId: notUuid }, new InvalidGoalId({ goalId: notUuid })],
  ["a blank name", { name: " " }, new BlankName()],
  ["a name over 100 characters", { name: "a".repeat(101) }, new NameTooLong({ longest: 100 })],
  [
    "an unknown currency",
    { target: { ...target, currency: "XYZ" } },
    new UnknownCurrency({ currency: "XYZ" }),
  ],
  ["a target of zero", { target: { ...target, amount: 0 } }, new AmountNotPositive({ amount: 0 })],
  [
    "a target with a fraction",
    { target: { ...target, amount: 0.5 } },
    new InexactAmount({ amount: 0.5 }),
  ],
  [
    "a deadline that is no date",
    { deadline: "2026-02-30" },
    new InvalidDate({ date: "2026-02-30" }),
  ],
  [
    "a deadline that has passed",
    { deadline: "2026-01-18" },
    new DeadlinePassed({ deadline: "2026-01-18", earliest: "2026-01-19" }),
  ],
] as const) {
  it.effect(`a goal with ${what} is refused`, () =>
    story(
      ...anaAsks,
      Story.when(new CreateGoal({ ...createHouse, ...change })),
      Story.rejected(refusal),
      Story.then(house),
    ),
  );
}

const overdue = (is: boolean) => Story.query(GoalDetails, { goal: house.id }, { overdue: is });

it.effect("a goal is overdue from the day after its deadline in the user's time zone", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    Story.given(
      Settings.ref(ana),
      new TimeZoneSet({ timeZone: "Asia/Manila", userId: ana, agentId: agent }),
    ),
    as(ana),
    ...at("2026-06-30T15:59:00Z"),
    overdue(false),
    ...at("2026-06-30T16:00:00Z"),
    overdue(true),
    Story.query(GoalList, {}, [{ ...listedGoal, overdue: true }]),
  ),
);

it.effect("without a time zone, a goal is overdue once its deadline has ended everywhere", () =>
  story(
    ...givenGoal(house, new GoalCreated(createdGoal)),
    as(ana),
    ...at("2026-07-01T11:59:00Z"),
    overdue(false),
    ...at("2026-07-01T12:00:00Z"),
    overdue(true),
  ),
);

it.effect("a request ID sent again records nothing new, and answers with what was created", () =>
  story(
    ...anaAsks,
    Story.when(createHouse, { commandId: "request-1" }),
    Story.then(house, new GoalCreated(createdGoal)),
    Story.then(goalNameOf(ana, "House"), claimed),
    Story.when(new CreateGoal({ ...createHouse, name: "Other" }), { commandId: "request-1" }),
    Story.replied({
      command: "CreateGoal",
      input: {
        ownerId: ana,
        name: "House",
        amount: 200_000,
        currency: "PHP",
        deadline: "2026-06-30",
      },
    }),
    Story.then(house),
  ),
);
