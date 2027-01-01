import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { findGoal } from "./findGoal.ts";
import { GoalNameOrId } from "./GoalNameOrId.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";
import { goalReader } from "./goalReader.ts";
import { OwnedGoals, sortedGoals } from "./OwnedGoals.view.ts";
import { SeveralGoalsMatch } from "./SeveralGoalsMatch.rejection.ts";
import { ShownGoal } from "./shownGoal.ts";

export class GoalDetails extends Domain.Query(
  "GoalDetails",
  {
    middleware: [Session],
    input: { goal: GoalNameOrId },
    success: ShownGoal,
    rejects: [GoalNotFound, SeveralGoalsMatch],
  },
  {
    description:
      "One of the user's own goals, with its target, its deadline, its progress and what it holds per account and currency.",
  },
) {}

export const GoalDetailsLive = GoalDetails.toLayer(
  Effect.gen(function* () {
    const goals = yield* OwnedGoals;
    const accounts = yield* OwnedAccounts;
    const read = yield* goalReader;
    return Effect.fn(function* ({ goal }) {
      const userId = yield* CurrentUser;
      const found = findGoal(sortedGoals(yield* goals.get(userId).pipe(Effect.orDie)), goal);
      if ("_tag" in found) return yield* found;
      const owned = sortedAccounts(yield* accounts.get(userId).pipe(Effect.orDie));
      const [shown] = yield* read(userId, [found], owned);
      return yield* Effect.fromNullishOr(shown).pipe(Effect.orDie);
    });
  }),
);
