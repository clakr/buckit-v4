import * as Schema from "effect/Schema";
import { nameKey } from "../Name.ts";
import type { UserId } from "../User.id.ts";

export const AccountNameClaimId = Schema.String.pipe(Schema.brand("AccountNameClaimId"));
export type AccountNameClaimId = typeof AccountNameClaimId.Type;

export const accountNameClaimId = (ownerId: UserId, name: string): AccountNameClaimId =>
  AccountNameClaimId.make(JSON.stringify([ownerId, nameKey(name)]));
