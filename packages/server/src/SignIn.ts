import { AgentId } from "@buckit/domain/Agent.id";
import { CurrentAgent } from "@buckit/domain/CurrentAgent.context";
import { CurrentUser } from "@buckit/domain/CurrentUser.context";
import { NotSignedIn, Session } from "@buckit/domain/Session.middleware";
import { UserId } from "@buckit/domain/User.id";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

/** Who is making the current request. */
export class SignIn extends Context.Service<
  SignIn,
  { readonly current: Effect.Effect<{ userId: UserId; agentId: AgentId }, NotSignedIn> }
>()("Buckit/SignIn") {}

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
