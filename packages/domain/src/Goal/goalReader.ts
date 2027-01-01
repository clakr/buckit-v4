import type * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { earliestToday } from "../CalendarDate.ts";
import { latestRates } from "../ExchangeRate/latestRates.ts";
import type { Runtime } from "../Runtime.ts";
import { Settings } from "../Settings/Settings.aggregate.ts";
import type { UserId } from "../User.id.ts";
import type { OwnedGoal } from "./OwnedGoals.view.ts";
import { goalsNeedRates, type ShownGoal, shownGoal } from "./shownGoal.ts";

/** Shows a user's goals as of now, and asks for exchange rates only when one of them needs any. */
export const goalReader: Effect.Effect<
  (
    userId: UserId,
    goals: ReadonlyArray<typeof OwnedGoal.Type>,
    accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
  ) => Effect.Effect<ReadonlyArray<typeof ShownGoal.Type>, never, Runtime>,
  never,
  Effect.Services<typeof latestRates> | Context.Service.Identifier<typeof Settings>
> = Effect.gen(function* () {
  const settings = yield* Settings;
  const rates = yield* latestRates;
  return Effect.fn(function* (userId, goals, accounts) {
    const { timeZone } = yield* settings.get(userId);
    const now = {
      earliestToday: earliestToday(timeZone, yield* DateTime.now),
      rates: goalsNeedRates(goals, accounts) ? yield* rates : {},
    };
    return goals.map((goal) => shownGoal(goal, accounts, now));
  });
});
