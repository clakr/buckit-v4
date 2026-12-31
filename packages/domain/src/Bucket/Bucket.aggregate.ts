import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketCreated } from "./CreateBucket.command.ts";

/** Only its accounts know what a bucket holds, because each one guards its own earmarks. */
export class Bucket extends Domain.Aggregate("Bucket", {
  id: BucketId,
  state: Schema.Union([
    Schema.TaggedStruct("Uncreated", {}),
    Schema.TaggedStruct("Open", { ownerId: UserId }),
  ]),
  initial: { _tag: "Uncreated" },
  events: [BucketCreated],
  evolve: {
    BucketCreated: (_, e) => ({ _tag: "Open" as const, ownerId: e.ownerId }),
  },
}) {}
