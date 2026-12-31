import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { entryFields } from "../Entry.ts";
import { earmarkedFields } from "./earmarks.ts";

export class EarmarkReleased extends Domain.Event("EarmarkReleased", {
  bucketId: BucketId,
  amount: Amount,
  ...earmarkedFields,
  ...entryFields,
}) {}
