import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import { CurrentTimeZone } from "./CurrentTimeZone.context.ts";
import { CurrentUser } from "./CurrentUser.context.ts";
import { Settings } from "./Settings/Settings.aggregate.ts";

/** For a command that checks a date against today's. It comes after `Session`. */
export class UserTimeZone extends RpcMiddleware.Service<
  UserTimeZone,
  { provides: CurrentTimeZone; requires: CurrentUser }
>()("Buckit/UserTimeZone") {}

export const UserTimeZoneLive = Layer.effect(
  UserTimeZone,
  Effect.gen(function* () {
    const settings = yield* Settings;
    return Effect.fn(function* (effect) {
      const { timeZone } = yield* settings.get(yield* CurrentUser);
      return yield* Effect.provideService(effect, CurrentTimeZone, timeZone);
    });
  }),
);
