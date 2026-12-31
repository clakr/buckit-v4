import * as Schema from "effect/Schema";

export const BucketId = Schema.String.pipe(Schema.brand("BucketId"));
export type BucketId = typeof BucketId.Type;
