import * as Schema from "effect/Schema";
import { BucketId } from "./Bucket.id.ts";

export const NamedBucket = Schema.Struct({ bucketId: BucketId, name: Schema.String });
