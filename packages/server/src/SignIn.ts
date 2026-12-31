import type { AgentId } from "@buckit/domain/Agent.id";
import type { NotSignedIn } from "@buckit/domain/Session.middleware";
import type { UserId } from "@buckit/domain/User.id";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";

/** Who is making the current request. */
export class SignIn extends Context.Service<
  SignIn,
  { readonly current: Effect.Effect<{ userId: UserId; agentId: AgentId }, NotSignedIn> }
>()("Buckit/SignIn") {}
