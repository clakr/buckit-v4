import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { Account } from "./Account.aggregate.ts";
import { EntryStore } from "./EntryStore.ts";
import { entryEvents, recordedEntry } from "./recordedEntry.ts";

export class EntryIndex extends Domain.Projection("EntryIndex", {
  from: [Account],
  key: Account,
  on: entryEvents,
}) {}

export const EntryIndexLive = EntryIndex.toLayer(
  Effect.gen(function* () {
    const { store } = yield* EntryStore;
    return (batch) =>
      store(
        batch.map(({ source, event, envelope }) => ({
          date: event.date,
          place: envelope.seq,
          entry: recordedEntry(event, {
            accountId: source.id,
            place: envelope.seq,
            recordedAt: DateTime.formatIso(envelope.at),
          }),
        })),
      );
  }),
);
