import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MatchingBucket } from "./NamedBucket.ts";

export class BucketNotFound extends Domain.Rejection(
  "BucketNotFound",
  { bucket: Schema.String, similar: Schema.Array(MatchingBucket) },
  {
    description:
      "The user has no bucket with this name or ID. Buckets whose names contain it are listed.",
  },
) {}
