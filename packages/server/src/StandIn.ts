import * as Cloudflare from "@alchemy.run/cloudflare";
import { AgentId } from "@buckit/domain/Agent.id";
import { NotSignedIn } from "@buckit/domain/Session.middleware";
import { UserId } from "@buckit/domain/User.id";
import { AlchemyContext } from "alchemy/AlchemyContext";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { SignIn } from "./SignIn.ts";

const standInBinding = "STAND_IN";

/** Lets the stand-in user in. Only a stack run by `alchemy dev` gets it, never a deployed one. */
export const standInEnv = Effect.map(
  Effect.serviceOption(AlchemyContext),
  (context): Record<string, string> =>
    Option.isSome(context) && context.value.dev ? { [standInBinding]: "allowed" } : {},
);

/** One fixed user and agent in place of sign-in. */
export const StandInLive = Layer.effect(
  SignIn,
  Effect.gen(function* () {
    const env: Record<string, unknown> = yield* Cloudflare.WorkerEnvironment;
    return {
      current: Effect.suspend(() =>
        env[standInBinding] === "allowed"
          ? Effect.succeed({
              userId: UserId.make("stand-in-user"),
              agentId: AgentId.make("stand-in-agent"),
            })
          : Effect.fail(new NotSignedIn()),
      ),
    };
  }),
);
