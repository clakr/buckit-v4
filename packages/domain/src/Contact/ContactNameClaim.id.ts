import * as Schema from "effect/Schema";
import { nameKey } from "../Name.ts";
import type { UserId } from "../User.id.ts";

export const ContactNameClaimId = Schema.String.pipe(Schema.brand("ContactNameClaimId"));
export type ContactNameClaimId = typeof ContactNameClaimId.Type;

export const contactNameClaimId = (ownerId: UserId, name: string): ContactNameClaimId =>
  ContactNameClaimId.make(JSON.stringify([ownerId, nameKey(name)]));
