import * as Cloudflare from "@alchemy.run/cloudflare";
import { AccountEntry, EntryStore } from "@buckit/domain/Account/EntryStore";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export const EntryDatabase = Cloudflare.D1.Database("EntryDatabase", {
  migrations: "./packages/server/migrations",
});

const EntryJson = Schema.fromJsonString(AccountEntry);
const encode = Schema.encodeSync(EntryJson);
const decode = Schema.decodeUnknownSync(EntryJson);

interface Row {
  readonly date: string;
  readonly place: number;
  readonly entry: string;
}

export const D1EntryStore = Layer.effect(
  EntryStore,
  Effect.gen(function* () {
    const db = yield* Cloudflare.D1.QueryDatabase(yield* EntryDatabase);
    const insert = db.prepare(
      `INSERT INTO entries (account_id, date, place, entry) VALUES (?, ?, ?, ?)
       ON CONFLICT (account_id, place) DO UPDATE SET date = excluded.date, entry = excluded.entry`,
    );
    const first = db.prepare(
      `SELECT date, place, entry FROM entries WHERE account_id = ?
       ORDER BY date DESC, place DESC LIMIT ?`,
    );
    const next = db.prepare(
      `SELECT date, place, entry FROM entries WHERE account_id = ? AND (date, place) < (?, ?)
       ORDER BY date DESC, place DESC LIMIT ?`,
    );
    return {
      store: (entries) =>
        db
          .batch(
            entries.map(({ date, place, entry }) =>
              insert.bind(entry.accountId, date, place, encode(entry)),
            ),
          )
          .pipe(Effect.asVoid),
      newestFirst: (accountId, after, take) =>
        (after === undefined
          ? first.bind(accountId, take)
          : next.bind(accountId, after.date, after.place, take)
        )
          .all<Row>()
          .pipe(
            Effect.map(({ results }) =>
              results.map(({ date, place, entry }) => ({ date, place, entry: decode(entry) })),
            ),
          ),
    };
  }),
).pipe(Layer.provide(Cloudflare.D1.QueryDatabaseBinding));
