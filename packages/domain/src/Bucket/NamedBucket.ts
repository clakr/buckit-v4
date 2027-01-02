import * as Schema from "effect/Schema";
import { ownerField } from "../Sharing/shownPeople.ts";
import { BucketId } from "./Bucket.id.ts";

export const NamedBucket = Schema.Struct({ bucketId: BucketId, name: Schema.String });

/** A bucket to pick from several. Two can have the same name when one is someone else's. */
export const MatchingBucket = Schema.Struct({ ...NamedBucket.fields, ...ownerField });
