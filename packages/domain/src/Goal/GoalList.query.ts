import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { EntryIndex } from "../Account/EntryIndex.projection.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { reader, usableViews } from "../Sharing/reader.ts";
import { goalReader } from "./goalReader.ts";
import { isListed, ShownGoal } from "./shownGoal.ts";

export class GoalList extends Domain.Query(
  "GoalList",
  {
    middleware: [Session],
    input: {
      includeEnded: Schema.optionalKey(Schema.Boolean).annotate({
        description:
          "Whether to list abandoned goals too, and achieved ones that hold nothing. They are left out by default.",
      }),
    },
    success: Schema.Array(ShownGoal),
    // Writes about goals are followed by this list, so it also waits until the releases of an
    // abandoned goal can be listed and a backup would hold what was written.
    waitsFor: [...usableViews, EntryIndex, ...histories],
  },
  {
    description:
      "The open goals that the user owns or is a member of, and achieved ones that still hold money, each with its target, its deadline, its progress and what it holds per account and currency, in alphabetical order. The others can be included.",
  },
) {}

export const GoalListLive = GoalList.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    const read = yield* goalReader;
    return Effect.fn(function* ({ includeEnded = false }) {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      const shown = yield* read(userId, usable.goals, usable);
      return shown.filter((goal) => includeEnded || isListed(goal));
    });
  }),
);
