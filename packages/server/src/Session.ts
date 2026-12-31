import { CurrentAgent } from "@buckit/domain/CurrentAgent.context";
import { CurrentUser } from "@buckit/domain/CurrentUser.context";
import { Session } from "@buckit/domain/Session.middleware";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { SignIn } from "./SignIn.ts";

export const SessionLive = Layer.effect(
  Session,
  Effect.gen(function* () {
    const { current } = yield* SignIn;
    return (effect) =>
      Effect.flatMap(current, ({ userId, agentId }) =>
        effect.pipe(
          Effect.provideService(CurrentUser, userId),
          Effect.provideService(CurrentAgent, agentId),
        ),
      );
  }),
);
