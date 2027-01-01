import * as Schema from "effect/Schema";
import type { DebtId } from "../Debt/Debt.id.ts";
import { AccountId } from "./Account.id.ts";

export const EntryId = Schema.String.pipe(Schema.brand("EntryId"));
export type EntryId = typeof EntryId.Type;

/** The ID of the entry in this place of an account or a debt. */
export const entryId = (recordedOn: AccountId | DebtId, place: number | string): EntryId =>
  EntryId.make(`${recordedOn}:${place}`);

/** The account that an entry ID names. Text that isn't an entry ID still gives one, but no entry has its place. */
export const accountIdOf = (id: EntryId): AccountId =>
  AccountId.make(id.slice(0, id.lastIndexOf(":")));

/** The place that an entry ID names, as text. */
export const placeOf = (id: EntryId): string => id.slice(id.lastIndexOf(":") + 1);
