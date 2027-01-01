import * as Cloudflare from "@alchemy.run/cloudflare";
import { HistoryStore } from "@buckit/domain/History/HistoryStore";
import { PastEvent } from "@buckit/domain/History/recordedEvents";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { EntryDatabase } from "./D1EntryStore.ts";

const encode = Schema.encodeSync(Schema.fromJsonString(PastEvent.fields.event));

export const D1HistoryStore = Layer.effect(
  HistoryStore,
  Effect.gen(function* () {
    const db = yield* Cloudflare.D1.QueryDatabase(yield* EntryDatabase);
    const insert = db.prepare(
      `INSERT INTO history (stream, place, recorded_at, event) VALUES (?, ?, ?, ?)
       ON CONFLICT (stream, place) DO UPDATE SET recorded_at = excluded.recorded_at, event = excluded.event`,
    );
    return {
      store: (events) =>
        db
          .batch(
            events.map(({ stream, place, recordedAt, event }) =>
              insert.bind(stream, place, recordedAt, encode(event)),
            ),
          )
          .pipe(Effect.asVoid),
    };
  }),
).pipe(Layer.provide(Cloudflare.D1.QueryDatabaseBinding));
