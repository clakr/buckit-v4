import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import { CurrentEmail } from "./CurrentEmail.context.ts";
import { CurrentUser } from "./CurrentUser.context.ts";
import { emailKey } from "./Email.ts";
import { People } from "./People.ts";

/** For a request that invites, answers or hands over, which record an email address. It comes after `Session`. */
export class UserEmail extends RpcMiddleware.Service<
  UserEmail,
  { provides: CurrentEmail; requires: CurrentUser }
>()("Buckit/UserEmail") {}

export const UserEmailLive = Layer.effect(
  UserEmail,
  Effect.gen(function* () {
    const { named } = yield* People;
    return Effect.fn(function* (effect) {
      const [person] = yield* named([yield* CurrentUser]);
      return yield* Effect.provideService(effect, CurrentEmail, emailKey(person?.email ?? ""));
    });
  }),
);
