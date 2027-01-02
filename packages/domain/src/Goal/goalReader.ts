import type * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { earliestToday } from "../CalendarDate.ts";
import { latestRates } from "../ExchangeRate/latestRates.ts";
import type { Runtime } from "../Runtime.ts";
import { Settings } from "../Settings/Settings.aggregate.ts";
import type { Usable } from "../Sharing/reader.ts";
import type { UserId } from "../User.id.ts";
import { goalsNeedRates, type ShownGoal, shownGoal } from "./shownGoal.ts";

/** Shows a user's goals as of now, and asks for exchange rates only when one of them needs any. */
export const goalReader: Effect.Effect<
  (
    userId: UserId,
    goals: Usable["goals"],
    usable: Usable,
  ) => Effect.Effect<ReadonlyArray<typeof ShownGoal.Type>, never, Runtime>,
  never,
  Effect.Services<typeof latestRates> | Context.Service.Identifier<typeof Settings>
> = Effect.gen(function* () {
  const settings = yield* Settings;
  const rates = yield* latestRates;
  return Effect.fn(function* (userId, goals, usable) {
    const { timeZone } = yield* settings.get(userId);
    const everywhere = [...usable.accounts, ...usable.elsewhere];
    const now = {
      earliestToday: earliestToday(timeZone, yield* DateTime.now),
      rates: goalsNeedRates(goals, everywhere) ? yield* rates : {},
    };
    return goals.map((goal) => shownGoal(goal, usable, userId, now));
  });
});
