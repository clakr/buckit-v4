import { AgentId } from "@buckit/domain/Agent.id";
import { CurrentAgent } from "@buckit/domain/CurrentAgent.context";
import { CurrentUser } from "@buckit/domain/CurrentUser.context";
import type { Session } from "@buckit/domain/Session.middleware";
import { UserId } from "@buckit/domain/User.id";
import { RuntimeContext } from "alchemy";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import { Auth } from "./Auth.ts";
import { standIn } from "./StandIn.ts";

/** Who is making the current request. */
export class SignIn extends Context.Service<
  SignIn,
  { readonly userId: UserId; readonly agentId: AgentId }
>()("Buckit/SignIn") {}

/** Runs what a route asks of the domain as the person and agent who made the request. */
export const sessionOf =
  ({ userId, agentId }: typeof SignIn.Service): typeof Session.Service =>
  (effect) =>
    effect.pipe(
      Effect.provideService(CurrentUser, userId),
      Effect.provideService(CurrentAgent, agentId),
    );

/** A session belongs to a browser, so the web app is what acts for the user. */
const webApp = AgentId.make("web-app");

/** Lets a request reach the routes it is provided to only from someone signed in, or from the stand-in. */
export const SignInRequired = HttpRouter.middleware<{ provides: SignIn }>()(
  Effect.gen(function* () {
    const auth = yield* Auth;
    const allowedStandIn = yield* standIn;
    return (route) =>
      Effect.gen(function* () {
        const session = yield* auth
          .getSession()
          .pipe(Effect.provide(RuntimeContext.phantom), Effect.orDie);
        const signIn =
          session === null
            ? allowedStandIn
            : { userId: UserId.make(session.user.id), agentId: webApp };
        return signIn === undefined
          ? HttpServerResponse.text("Sign in first.", { status: 401 })
          : yield* Effect.provideService(route, SignIn, signIn);
      });
  }),
).layer;
