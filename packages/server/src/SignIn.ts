import { AgentId } from "@buckit/domain/Agent.id";
import { CurrentAgent } from "@buckit/domain/CurrentAgent.context";
import { CurrentUser } from "@buckit/domain/CurrentUser.context";
import type { Session } from "@buckit/domain/Session.middleware";
import type { UserId } from "@buckit/domain/User.id";
import { RuntimeContext } from "alchemy";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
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

/** The web app, as the agent of what is done with a session. */
const webApp = AgentId.make("web-app");

/** Lets a request reach the routes it is provided to only from someone signed in to the web app. */
export const SessionRequired = HttpRouter.middleware<{ provides: SignIn }>()(
  Effect.gen(function* () {
    const auth = yield* Auth;
    return (route) =>
      Effect.gen(function* () {
        const { headers } = yield* HttpServerRequest.HttpServerRequest;
        const userId = yield* auth
          .signedInUserOf(new Headers(headers))
          .pipe(Effect.provide(RuntimeContext.phantom));
        return userId === undefined
          ? HttpServerResponse.text("Sign in to buckit first.", { status: 401 })
          : yield* Effect.provideService(route, SignIn, { userId, agentId: webApp });
      });
  }),
).layer;

/** Lets a request reach the routes it is provided to only from a connected agent, or the stand-in. */
export const AgentRequired = HttpRouter.middleware<{ provides: SignIn }>()(
  Effect.gen(function* () {
    const auth = yield* Auth;
    const allowedStandIn = yield* standIn;
    const refusal = (reason: string) =>
      HttpServerResponse.text("Connect to buckit first.", {
        status: 401,
        headers: {
          "www-authenticate": `Bearer ${reason}resource_metadata="${auth.accessInstructions}"`,
        },
      });
    return (route) =>
      Effect.gen(function* () {
        const { headers } = yield* HttpServerRequest.HttpServerRequest;
        if (headers.authorization === undefined) {
          return allowedStandIn === undefined
            ? refusal("")
            : yield* Effect.provideService(route, SignIn, allowedStandIn);
        }
        const token = /^Bearer +(\S+)$/i.exec(headers.authorization)?.[1];
        const agent =
          token === undefined
            ? undefined
            : yield* auth.connectedAgentOf(token).pipe(Effect.provide(RuntimeContext.phantom));
        return agent === undefined
          ? refusal('error="invalid_token", ')
          : yield* Effect.provideService(route, SignIn, agent);
      });
  }),
).layer;
