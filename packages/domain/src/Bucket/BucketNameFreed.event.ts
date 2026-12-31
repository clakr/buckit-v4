import * as Domain from "@alchemy.run/domain";
import { BucketId } from "./Bucket.id.ts";

export class BucketNameFreed extends Domain.Event("BucketNameFreed", {
  bucketId: BucketId,
}) {}
