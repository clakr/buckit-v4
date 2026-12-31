import * as Domain from "@alchemy.run/domain";
import { BucketId } from "./Bucket.id.ts";

export class BucketNameTaken extends Domain.Rejection(
  "BucketNameTaken",
  { bucketId: BucketId },
  {
    description:
      "Another of the user's open buckets has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}
