import * as Domain from "@alchemy.run/domain";
import { BucketId } from "./Bucket.id.ts";

export class BucketNameClaimed extends Domain.Event("BucketNameClaimed", {
  bucketId: BucketId,
}) {}
