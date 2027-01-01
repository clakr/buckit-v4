import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import type { Runtime } from "../Runtime.ts";
import type { PastEvent } from "./recordedEvents.ts";

/** Holds a copy of everything that was ever recorded, for backups. */
export class HistoryStore extends Context.Service<
  HistoryStore,
  {
    /** Storing the same event again changes nothing. */
    readonly store: (events: ReadonlyArray<PastEvent>) => Effect.Effect<void, never, Runtime>;
  }
>()("Buckit/HistoryStore") {}
