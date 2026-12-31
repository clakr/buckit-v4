import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameTaken } from "./BucketNameTaken.rejection.ts";

export class BucketCreated extends Domain.Event("BucketCreated", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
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
    reply: recordedReply,
  },
  { description: "Create a bucket: an open-ended purpose to set money aside for." },
) {}
