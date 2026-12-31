import * as Schema from "effect/Schema";
import { AccountId } from "./Account.id.ts";

export const EntryId = Schema.String.pipe(Schema.brand("EntryId"));
export type EntryId = typeof EntryId.Type;

export const entryId = (accountId: AccountId, place: number | string): EntryId =>
  EntryId.make(`${accountId}:${place}`);

/** The account that an entry ID names. Text that isn't an entry ID still gives one, but no entry has its place. */
export const accountIdOf = (id: EntryId): AccountId =>
  AccountId.make(id.slice(0, id.lastIndexOf(":")));

/** The place that an entry ID names, as text. */
export const placeOf = (id: EntryId): string => id.slice(id.lastIndexOf(":") + 1);
