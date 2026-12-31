import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { EntryStore, type StoredEntry } from "../src/Account/EntryStore.ts";

export const MemoryEntryStore = Layer.sync(EntryStore, () => {
  const stored = new Map<string, StoredEntry>();
  return {
    store: (entries) =>
      Effect.sync(() => {
        for (const entry of entries) stored.set(entry.entry.entryId, entry);
      }),
    newestFirst: (accountId, after, take) =>
      Effect.sync(() =>
        [...stored.values()]
          .filter(({ entry }) => entry.accountId === accountId)
          .sort((a, b) => b.date.localeCompare(a.date) || b.place - a.place)
          .filter(
            ({ date, place }) =>
              after === undefined ||
              date < after.date ||
              (date === after.date && place < after.place),
          )
          .slice(0, take),
      ),
  };
});
