import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { GoalCreated, CreateGoal } from "../src/Goal/CreateGoal.command.ts";
import { GoalDetails } from "../src/Goal/GoalDetails.query.ts";
import { GoalNameClaimed } from "../src/Goal/GoalNameClaimed.event.ts";
import { GoalNameFreed } from "../src/Goal/GoalNameFreed.event.ts";
import { GoalNameTaken } from "../src/Goal/GoalNameTaken.rejection.ts";
import { GoalNotFound } from "../src/Goal/GoalNotFound.rejection.ts";
import { GoalRenamed, RenameGoal } from "../src/Goal/RenameGoal.command.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  at,
  ben,
  goalNameOf,
  createdGoal,
  createHouse,
  given,
  givenGoal,
  givenHouseInSavings,
  handlers,
  opened,
  savings,
  throughAgent,
  house,
  laptop,
  noTimeZone,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const request = { goalId: house.id, ownerId: ana, currentName: "House", name: "Home" };
const by = { ownerId: ana, userId: ana, agentId: agent };
const renamed = new GoalRenamed({ name: "Home", ...by });
const freed = new GoalNameFreed({ goalId: house.id });
const claimed = new GoalNameClaimed({ goalId: house.id });
const givenHouse = givenGoal(house, new GoalCreated(createdGoal));
const anaAsks = [...at("2026-01-20T08:00:00Z"), as(ana), throughAgent, noTimeZone] as const;

it.effect("a goal gets another name, also where accounts hold money for it", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenHouseInSavings,
    ...anaAsks,
    Story.when(new RenameGoal(request)),
    Story.then(house, renamed),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.then(goalNameOf(ana, "Home"), claimed),
    Story.query(
      GoalDetails,
      { goal: "home" },
      {
        name: "Home",
        totals: [{ currency: opened.currency, decimals: 2, held: 80_000, spent: 0 }],
      },
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { earmarks: [{ goalId: house.id, name: "Home", amount: 80_000 }] },
    ),
    Story.query(GoalDetails, { goal: "House" }),
    Story.rejected(new GoalNotFound({ goal: "House", similar: [] })),
  ),
);

it.effect("the name a goal had can be used for another one", () =>
  story(
    ...givenHouse,
    ...anaAsks,
    Story.when(new RenameGoal(request)),
    Story.then(house, renamed),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.then(goalNameOf(ana, "Home"), claimed),
    Story.when(new CreateGoal({ ...createHouse, goalId: laptop.id, name: "house" })),
    Story.then(laptop, new GoalCreated({ ...createdGoal, name: "house" })),
    Story.then(goalNameOf(ana, "House"), new GoalNameClaimed({ goalId: laptop.id })),
  ),
);

it.effect("a goal can't take the name of another open one, ignoring case and spacing", () =>
  story(
    ...givenHouse,
    ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: "Laptop" })),
    ...anaAsks,
    Story.when(new RenameGoal({ ...request, name: " LAPTOP " })),
    Story.rejected(new GoalNameTaken({ goalId: laptop.id })),
    Story.then(house),
  ),
);

it.effect("a goal's own name can change in case or spacing only", () =>
  story(
    ...givenHouse,
    ...anaAsks,
    Story.when(new RenameGoal({ ...request, name: "HOUSE" })),
    Story.then(house, new GoalRenamed({ name: "HOUSE", ...by })),
    Story.then(goalNameOf(ana, "House")),
  ),
);

it.effect("a goal's new name follows the same rules as its first", () =>
  story(
    ...givenHouse,
    ...anaAsks,
    Story.when(new RenameGoal({ ...request, name: " " })),
    Story.rejected(new BlankName()),
    Story.when(new RenameGoal({ ...request, name: "a".repeat(101) })),
    Story.rejected(new NameTooLong({ longest: 100 })),
    Story.then(house),
  ),
);

it.effect(
  "a rename that names a goal by a name it no longer has is refused with its name now",
  () =>
    story(
      ...givenHouse,
      ...givenGoal(laptop, new GoalCreated({ ...createdGoal, name: "Laptop" })),
      ...anaAsks,
      ...["Holiday", "Laptop"].flatMap((currentName) => [
        Story.when(new RenameGoal({ ...request, currentName })),
        Story.rejected(new NameChanged({ name: "House" })),
      ]),
      Story.then(house),
    ),
);

it.effect("renaming someone else's goal is refused as if it did not exist", () =>
  story(
    ...givenHouse,
    as(ben),
    throughAgent,
    Story.when(new RenameGoal({ ...request, ownerId: ben })),
    Story.rejected(new GoalNotFound({ goal: house.id, similar: [] })),
    Story.when(new RenameGoal(request)),
    Story.rejected(new NotOwner()),
    Story.then(house),
  ),
);

it.effect("a rename sent again records nothing new, and answers with the name it gave", () =>
  story(
    ...givenHouse,
    ...anaAsks,
    Story.when(new RenameGoal(request), { commandId: "request-1" }),
    Story.then(house, renamed),
    Story.then(goalNameOf(ana, "House"), freed),
    Story.then(goalNameOf(ana, "Home"), claimed),
    Story.when(new RenameGoal({ ...request, name: "Other" }), { commandId: "request-1" }),
    Story.replied({ command: "RenameGoal", input: { name: "Home" } }),
    Story.then(house),
  ),
);
