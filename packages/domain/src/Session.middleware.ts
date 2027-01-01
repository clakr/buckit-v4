import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import type { CurrentAgent } from "./CurrentAgent.context.ts";
import type { CurrentUser } from "./CurrentUser.context.ts";

/** Says who makes a request. A request without a signed-in user never gets this far. */
export class Session extends RpcMiddleware.Service<
  Session,
  { provides: CurrentUser | CurrentAgent }
>()("Buckit/Session") {}
