import * as Schema from "effect/Schema";
import type { AccountId } from "./Account.id.ts";

export const EntryId = Schema.String.pipe(Schema.brand("EntryId"));
export type EntryId = typeof EntryId.Type;

export const entryId = (accountId: AccountId, place: number): EntryId =>
  EntryId.make(`${accountId}:${place}`);
