import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import type { Runtime } from "../Runtime.ts";
import type { PastEvent } from "./recordedEvents.ts";

type EventKind = PastEvent["event"]["_tag"];

/** Where an event sits among those of several things, newest first by when they were recorded. */
export type HistoryPosition = Pick<PastEvent, "recordedAt" | "stream" | "place">;

/** Holds a copy of everything that was ever recorded, for backups and the activity log. */
export class HistoryStore extends Context.Service<
  HistoryStore,
  {
    /** Storing the same event again changes nothing. */
    readonly store: (events: ReadonlyArray<PastEvent>) => Effect.Effect<void, never, Runtime>;
    /**
     * What was recorded on these things, newest first, starting after a position. Events recorded at
     * the same time are ordered by their thing and then by their place, both from the last.
     */
    readonly newestFirst: (
      streams: ReadonlyArray<string>,
      leavingOut: ReadonlyArray<EventKind>,
      after: HistoryPosition | undefined,
      take: number,
    ) => Effect.Effect<ReadonlyArray<PastEvent>, never, Runtime>;
    /** Every event of these kinds on these things, each thing's own in the order of their place. */
    readonly ofKinds: (
      streams: ReadonlyArray<string>,
      kinds: ReadonlyArray<EventKind>,
    ) => Effect.Effect<ReadonlyArray<PastEvent>, never, Runtime>;
  }
>()("Buckit/HistoryStore") {}
