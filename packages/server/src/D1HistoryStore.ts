import * as Cloudflare from "@alchemy.run/cloudflare";
import { HistoryStore } from "@buckit/domain/History/HistoryStore";
import { PastEvent } from "@buckit/domain/History/recordedEvents";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { EntryDatabase } from "./D1EntryStore.ts";

const EventJson = Schema.fromJsonString(PastEvent.fields.event);
const encode = Schema.encodeSync(EventJson);
const decode = Schema.decodeUnknownSync(EventJson);

interface Row {
  readonly stream: string;
  readonly place: number;
  readonly recorded_at: string;
  readonly event: string;
}

const pastEvents = ({
  results,
}: {
  readonly results: ReadonlyArray<Row>;
}): ReadonlyArray<PastEvent> =>
  results.map(({ stream, place, recorded_at, event }) => ({
    stream,
    place,
    recordedAt: recorded_at,
    event: decode(event),
  }));

// A query takes at most 100 values, so a list goes in as one.
const among = (column: string) => `${column} IN (SELECT value FROM json_each(?))`;
const kindOfEvent = "event ->> '$._tag'";

export const D1HistoryStore = Layer.effect(
  HistoryStore,
  Effect.gen(function* () {
    const db = yield* Cloudflare.D1.QueryDatabase(yield* EntryDatabase);
    const insert = db.prepare(
      `INSERT INTO history (stream, place, recorded_at, event) VALUES (?, ?, ?, ?)
       ON CONFLICT (stream, place) DO UPDATE SET recorded_at = excluded.recorded_at, event = excluded.event`,
    );
    const columns = "SELECT stream, place, recorded_at, event FROM history";
    const newest = "ORDER BY recorded_at DESC, stream DESC, place DESC LIMIT ?";
    const first = db.prepare(
      `${columns} WHERE ${among("stream")} AND NOT ${among(kindOfEvent)} ${newest}`,
    );
    const next = db.prepare(
      `${columns} WHERE ${among("stream")} AND NOT ${among(kindOfEvent)}
       AND (recorded_at, stream, place) < (?, ?, ?) ${newest}`,
    );
    const ofTheseKinds = db.prepare(
      `${columns} WHERE ${among("stream")} AND ${among(kindOfEvent)} ORDER BY stream, place`,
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
      newestFirst: (streams, leavingOut, after, take) => {
        const lists = [JSON.stringify(streams), JSON.stringify(leavingOut)] as const;
        return (
          after === undefined
            ? first.bind(...lists, take)
            : next.bind(...lists, after.recordedAt, after.stream, after.place, take)
        )
          .all<Row>()
          .pipe(Effect.map(pastEvents));
      },
      ofKinds: (streams, kinds) =>
        ofTheseKinds
          .bind(JSON.stringify(streams), JSON.stringify(kinds))
          .all<Row>()
          .pipe(Effect.map(pastEvents)),
    };
  }),
).pipe(Layer.provide(Cloudflare.D1.QueryDatabaseBinding));
