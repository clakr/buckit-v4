import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MatchingBucket } from "./NamedBucket.ts";

export class SeveralBucketsMatch extends Domain.Rejection(
  "SeveralBucketsMatch",
  { bucket: Schema.String, matches: Schema.Array(MatchingBucket) },
  {
    description:
      "Several of the user's buckets match. They are listed, each with its owner when that is someone else, to pick one by its ID.",
  },
) {}
