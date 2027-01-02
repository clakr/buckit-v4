import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { reader } from "../Sharing/reader.ts";
import { findGoal } from "./findGoal.ts";
import { GoalNameOrId } from "./GoalNameOrId.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";
import { goalReader } from "./goalReader.ts";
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
      "One of the goals that the user owns or is a member of, with its target, its deadline, its progress and what it holds per account and currency.",
  },
) {}

export const GoalDetailsLive = GoalDetails.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    const read = yield* goalReader;
    return Effect.fn(function* ({ goal }) {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      const found = findGoal(usable.goals, goal, userId, usable.people);
      if ("_tag" in found) return yield* found;
      const [shown] = yield* read(userId, [found], usable);
      return yield* Effect.fromNullishOr(shown).pipe(Effect.orDie);
    });
  }),
);
