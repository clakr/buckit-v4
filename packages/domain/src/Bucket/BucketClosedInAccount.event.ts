import * as Domain from "@alchemy.run/domain";
import { BucketId } from "./Bucket.id.ts";

/** Tells an account that the bucket is closed, so that no reversal there gives money back to it. */
export class BucketClosedInAccount extends Domain.Event("BucketClosedInAccount", {
  bucketId: BucketId,
}) {}
