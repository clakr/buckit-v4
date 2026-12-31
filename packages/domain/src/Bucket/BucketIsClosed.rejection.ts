import * as Domain from "@alchemy.run/domain";
import { BucketId } from "./Bucket.id.ts";

export class BucketIsClosed extends Domain.Rejection(
  "BucketIsClosed",
  { bucketId: BucketId },
  { description: "The bucket is closed, which is final. Nothing can be recorded for it." },
) {}
