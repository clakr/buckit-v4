import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AmountNotPositive } from "../src/AmountNotPositive.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { GoalAbandoned } from "../src/Goal/AbandonGoal.command.ts";
import { GoalAchieved } from "../src/Goal/AchieveGoal.command.ts";
import { ChangeGoal, GoalChanged } from "../src/Goal/ChangeGoal.command.ts";
import { GoalCreated } from "../src/Goal/CreateGoal.command.ts";
import { DeadlinePassed } from "../src/Goal/DeadlinePassed.rejection.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { GoalIsAbandoned } from "../src/Goal/GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "../src/Goal/GoalIsAchieved.rejection.ts";
import { GoalNotFound } from "../src/Goal/GoalNotFound.rejection.ts";
import { InvalidDate } from "../src/InvalidDate.rejection.ts";
import { UnknownCurrency } from "../src/UnknownCurrency.rejection.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  createdGoal,
  givenGoal,
  handlers,
  house,
  noTimeZone,
  refusedAsReused,
  throughAgent,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });
const by = { ownerId: ana, userId: ana, agentId: agent };
const { target, deadline } = createdGoal;
const goalId = house.id;
const givenHouse = [
  ...givenGoal(house, new GoalCreated(createdGoal)),
  ...at("2026-01-20T08:00:00Z"),
  as(ana),
  throughAgent,
  noTimeZone,
] as const;
const dollars = { amount: 5_000, currency: Currency.make("USD") };

it.effect("a goal's target can change, also to another currency, and its deadline stays", () =>
  story(
    ...givenHouse,
    Story.when(new ChangeGoal({ goalId, target: dollars })),
    Story.then(house, new GoalChanged({ ...by, target: { ...dollars, decimals: 2 }, deadline })),
    Story.query(
      GoalDetails,
      { goal: goalId },
      { name: "House", target: { ...dollars, decimals: 2 }, deadline },
    ),
  ),
);

it.effect("a goal's deadline can change, and its target stays", () =>
  story(
    ...givenHouse,
    Story.when(new ChangeGoal({ goalId, deadline: "2026-12-31" })),
    Story.then(house, new GoalChanged({ ...by, target, deadline: "2026-12-31" })),
    Story.query(GoalDetails, { goal: goalId }, { target, deadline: "2026-12-31" }),
  ),
);

it.effect("setting the target and deadline a goal already has records nothing", () =>
  story(
    ...givenHouse,
    Story.when(new ChangeGoal({ goalId, target: { amount: 200_000, currency: "PHP" }, deadline })),
    Story.then(house),
    Story.when(new ChangeGoal({ goalId })),
    Story.then(house),
  ),
);

it.effect("an overdue goal can get another target without another deadline", () =>
  story(
    ...givenHouse,
    ...at("2026-08-01T08:00:00Z"),
    Story.when(new ChangeGoal({ goalId, target: dollars, deadline })),
    Story.then(house, new GoalChanged({ ...by, target: { ...dollars, decimals: 2 }, deadline })),
    Story.query(GoalDetails, { goal: goalId }, { overdue: true }),
  ),
);

for (const [what, change, refusal] of [
  [
    "a passed deadline",
    { deadline: "2026-01-18" },
    new DeadlinePassed({ deadline: "2026-01-18", earliest: "2026-01-19" }),
  ],
  ["a deadline that is no date", { deadline: "soon" }, new InvalidDate({ date: "soon" })],
  [
    "a target below zero",
    { target: { amount: -1, currency: "PHP" } },
    new AmountNotPositive({ amount: -1 }),
  ],
  [
    "an unknown currency",
    { target: { amount: 1, currency: "XYZ" } },
    new UnknownCurrency({ currency: "XYZ" }),
  ],
] as const) {
  it.effect(`a goal can't be changed to ${what}`, () =>
    story(
      ...givenHouse,
      Story.when(new ChangeGoal({ goalId, ...change })),
      Story.rejected(refusal),
      Story.then(house),
    ),
  );
}

for (const [what, ended, refusal] of [
  ["an achieved", new GoalAchieved(by), new GoalIsAchieved({ goalId })],
  ["an abandoned", new GoalAbandoned(by), new GoalIsAbandoned({ goalId })],
] as const) {
  it.effect(`${what} goal can't be changed`, () =>
    story(
      ...givenHouse,
      Story.given(house, ended),
      Story.when(new ChangeGoal({ goalId, deadline: "2026-12-31" })),
      Story.rejected(refusal),
      Story.then(house),
    ),
  );
}

it.effect("changing someone else's goal is refused as if it did not exist", () =>
  story(
    ...givenHouse,
    as(ben),
    Story.when(new ChangeGoal({ goalId, deadline: "2026-12-31" })),
    Story.rejected(new GoalNotFound({ goal: goalId, similar: [] })),
    Story.then(house),
  ),
);

it.effect("a request ID can't be used again for a different change", () =>
  story(
    ...givenHouse,
    Story.when(new ChangeGoal({ goalId, deadline: "2026-12-31" }), { commandId: "request-1" }),
    Story.then(house, new GoalChanged({ ...by, target, deadline: "2026-12-31" })),
    Story.when(new ChangeGoal({ goalId, deadline: "2027-12-31" }), { commandId: "request-1" }),
    refusedAsReused("request-1"),
    Story.then(house),
  ),
);
