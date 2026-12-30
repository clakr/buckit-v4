import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import type { CurrentAgent } from "./CurrentAgent.context.ts";
import type { CurrentUser } from "./CurrentUser.context.ts";

export class NotSignedIn extends Schema.TaggedError<NotSignedIn>()("NotSignedIn", {}) {}

export class Session extends RpcMiddleware.Service<
  Session,
  { provides: CurrentUser | CurrentAgent }
>()("Buckit/Session", { error: NotSignedIn }) {}
