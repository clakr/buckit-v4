import { People } from "@buckit/domain/People";
import { RuntimeContext } from "alchemy";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { Auth } from "./Auth.ts";
import { standIn, standInPerson } from "./StandIn.ts";

/** Tells who the users are from what they sign in with. */
export const AuthPeople = Layer.effect(
  People,
  Effect.gen(function* () {
    const auth = yield* Auth;
    const allowedStandIn = yield* standIn;
    return {
      named: Effect.fn(function* (userIds) {
        const known = yield* auth.peopleNamed(userIds).pipe(Effect.provide(RuntimeContext.phantom));
        const isMissing =
          allowedStandIn !== undefined &&
          userIds.includes(allowedStandIn.userId) &&
          !known.some(({ userId }) => userId === allowedStandIn.userId);
        return isMissing ? [...known, standInPerson] : known;
      }),
    };
  }),
);
