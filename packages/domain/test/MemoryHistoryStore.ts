import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { type HistoryPosition, HistoryStore } from "../src/History/HistoryStore.ts";
import type { PastEvent } from "../src/History/recordedEvents.ts";

const inOrder = (a: HistoryPosition, b: HistoryPosition): number =>
  a.recordedAt.localeCompare(b.recordedAt) || a.stream.localeCompare(b.stream) || a.place - b.place;

export const MemoryHistoryStore = Layer.sync(HistoryStore, () => {
  const stored = new Map<string, PastEvent>();
  return {
    store: (events) =>
      Effect.sync(() => {
        for (const event of events) stored.set(`${event.stream}:${event.place}`, event);
      }),
    newestFirst: (streams, leavingOut, after, take) =>
      Effect.sync(() =>
        [...stored.values()]
          .filter(
            ({ stream, event }) => streams.includes(stream) && !leavingOut.includes(event._tag),
          )
          .filter((event) => after === undefined || inOrder(event, after) < 0)
          .sort((a, b) => inOrder(b, a))
          .slice(0, take),
      ),
    ofKinds: (streams, kinds) =>
      Effect.sync(() =>
        [...stored.values()]
          .filter(({ stream, event }) => streams.includes(stream) && kinds.includes(event._tag))
          .sort((a, b) => a.place - b.place),
      ),
  };
});
