import { BuckitApi } from "@buckit/domain/BuckitApi.api";
import { Session } from "@buckit/domain/Session.middleware";
import * as Effect from "effect/Effect";
import type { Scope } from "effect/Scope";
import { sessionOf, SignIn } from "./SignIn.ts";

/** Makes the client that routes reach buckit with, each request as the person who makes it. */
export const signedInBuckit = Effect.gen(function* () {
  const services =
    yield* Effect.context<
      Exclude<Effect.Services<typeof BuckitApi.clientInProcess>, Session | Scope>
    >();
  return Effect.flatMap(SignIn, (signIn) =>
    BuckitApi.clientInProcess.pipe(
      Effect.provideService(Session, sessionOf(signIn)),
      Effect.provideContext(services),
    ),
  );
});
