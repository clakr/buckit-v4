import * as Schema from "effect/Schema";
import { nameKey } from "../Name.ts";
import type { UserId } from "../User.id.ts";

export const BucketNameClaimId = Schema.String.pipe(Schema.brand("BucketNameClaimId"));
export type BucketNameClaimId = typeof BucketNameClaimId.Type;

export const bucketNameClaimId = (ownerId: UserId, name: string): BucketNameClaimId =>
  BucketNameClaimId.make(JSON.stringify([ownerId, nameKey(name)]));
