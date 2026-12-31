import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";

export class BucketCreated extends Domain.Event("BucketCreated", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class BucketNameClaimed extends Domain.Event("BucketNameClaimed", {
  bucketId: BucketId,
}) {}

export class InvalidBucketId extends Domain.Rejection(
  "InvalidBucketId",
  { bucketId: BucketId },
  { description: "A bucket ID must be a UUID, in lowercase." },
) {}

export class BucketAlreadyExists extends Domain.Rejection(
  "BucketAlreadyExists",
  { bucketId: BucketId },
  { description: "A bucket with this ID already exists." },
) {}

export class BucketNameTaken extends Domain.Rejection(
  "BucketNameTaken",
  { bucketId: BucketId },
  {
    description:
      "Another of the user's open buckets has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}

export class CreateBucket extends Domain.Command(
  "CreateBucket",
  {
    middleware: [Session],
    input: {
      bucketId: BucketId.annotate({
        description: "A new lowercase UUID for the bucket. Send the same one again when retrying.",
      }),
      ownerId: UserId.annotate({ description: "The ID of the user creating the bucket." }),
      name: Schema.String,
    },
    events: [BucketCreated, BucketNameClaimed],
    rejects: [
      NotOwner,
      InvalidBucketId,
      BucketAlreadyExists,
      BlankName,
      NameTooLong,
      BucketNameTaken,
    ],
    /** What was recorded, which shows a sender that it reused a request ID for something else. */
    reply: { ownerId: UserId, name: Schema.String },
  },
  { description: "Create a bucket: an open-ended purpose to set money aside for." },
) {}
