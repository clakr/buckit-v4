import type * as Projection from "@alchemy.run/domain/Projection";
import type * as Effect from "effect/Effect";

/** What the platform provides to a handler while it runs, for a store it reaches outside the model. */
export type Runtime = Effect.Services<ReturnType<Projection.Handler<never>>>;
