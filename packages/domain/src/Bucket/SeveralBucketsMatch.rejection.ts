import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NamedBucket } from "./NamedBucket.ts";

export class SeveralBucketsMatch extends Domain.Rejection(
  "SeveralBucketsMatch",
  { bucket: Schema.String, matches: Schema.Array(NamedBucket) },
  { description: "Several of the user's buckets match. They are listed, to pick one by its ID." },
) {}
